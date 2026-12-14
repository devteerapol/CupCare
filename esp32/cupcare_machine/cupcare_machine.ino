// CupCare — เฟิร์มแวร์เครื่องรับแก้ว (ESP32, Arduino core 3.x)
//
// ขั้นตอน: สแกน QR บนมือถือ -> POST /api/machine/scan -> นับแก้วจากเซนเซอร์
//          -> ไม่มีแก้วเพิ่ม 8 วินาที (หรือกดปุ่มเสร็จสิ้น) -> POST /api/machine/complete
//
// ข้อมูลไม่หาย: ก่อนส่งผลรับแก้ว จะบันทึกลงหน่วยความจำถาวร (NVS) ก่อนเสมอ
// ถ้าส่งไม่สำเร็จ (Server ดับ / Wi-Fi หลุด / ไฟดับ) จะส่งซ้ำอัตโนมัติจนกว่า Server ตอบรับ
// Server ไม่นับซ้ำ เพราะใช้ sessionId เดิม
//
// ไลบรารีที่ต้องติดตั้ง (Library Manager): ArduinoJson (v7)
#include <WiFi.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <ArduinoJson.h>

#if __has_include("config.h")
#include "config.h"
#else
#error "คัดลอก config.example.h เป็น config.h แล้วแก้ค่าก่อน compile"
#endif

#include "pin_plan.h"

#define MAX_PENDING 30

enum class State { Idle, Collecting };

State state = State::Idle;
String sessionId;
uint32_t sessionStartMs = 0;
uint32_t lastCupMs = 0;
uint32_t cups = 0;

volatile uint32_t cupPulses = 0;
volatile uint32_t lastPulseMs = 0;

HardwareSerial Scanner(2);
String scanBuffer;
Preferences prefs;
uint32_t lastHeartbeatMs = 0;
uint32_t lastRetryMs = 0;

// ---------- ไฟ / เสียง ----------
void setPin(int pin, bool on) {
  if (pin < 0) return;
  if (pin == LED_OK_PIN && cupcare_pins::okActiveLow) on = !on;
  digitalWrite(pin, on ? HIGH : LOW);
}

void beep(int times, int ms = 80) {
  for (int i = 0; i < times; i++) {
    setPin(BUZZER_PIN, true);
    delay(ms);
    setPin(BUZZER_PIN, false);
    if (i < times - 1) delay(ms);
  }
}

void signalOk() {
  setPin(LED_ERROR_PIN, false);
  beep(1);
}

void signalError() {
  setPin(LED_ERROR_PIN, true);
  beep(3, 60);
  delay(600);
  setPin(LED_ERROR_PIN, false);
}

// ---------- เซนเซอร์นับแก้ว ----------
void IRAM_ATTR onCupPulse() {
  uint32_t now = millis();
  if (now - lastPulseMs >= CUP_DEBOUNCE_MS) {
    lastPulseMs = now;
    cupPulses++;
  }
}

// ---------- Wi-Fi ----------
void ensureWifi() {
  if (WiFi.status() == WL_CONNECTED) return;
  static uint32_t lastAttempt = 0;
  if (lastAttempt && millis() - lastAttempt < 5000) return;
  lastAttempt = millis();
  Serial.println("[wifi] connecting...");
  WiFi.disconnect();
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
}

// ---------- HTTP ----------
// คืนค่า HTTP status (หรือค่าติดลบถ้าเชื่อมต่อไม่ได้)
int postJson(const char *path, JsonDocument &body, JsonDocument &response) {
  if (WiFi.status() != WL_CONNECTED) return -1;
  HTTPClient http;
  http.setTimeout(HTTP_TIMEOUT_MS);
  http.setConnectTimeout(HTTP_TIMEOUT_MS);
  if (!http.begin(String(SERVER_URL) + path)) return -1;
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Machine-Id", MACHINE_ID);
  http.addHeader("X-Machine-Key", MACHINE_KEY);
  String payload;
  serializeJson(body, payload);
  int code = http.POST(payload);
  if (code > 0) {
    String text = http.getString();
    response.clear();
    deserializeJson(response, text);
    Serial.printf("[http] %s -> %d %s\n", path, code, text.c_str());
  } else {
    Serial.printf("[http] %s -> error %s\n", path, http.errorToString(code).c_str());
  }
  http.end();
  return code;
}

// ---------- คิวผลรับแก้วที่ยังส่งไม่สำเร็จ (เก็บใน NVS ไม่หายแม้ไฟดับ) ----------
void loadPending(JsonDocument &doc) {
  String raw = prefs.getString("pending", "[]");
  if (deserializeJson(doc, raw) || !doc.is<JsonArray>()) {
    doc.clear();
    doc.to<JsonArray>();
  }
}

void savePending(JsonDocument &doc) {
  String raw;
  serializeJson(doc, raw);
  prefs.putString("pending", raw);
}

void addPending(const String &id, uint32_t quantity) {
  JsonDocument doc;
  loadPending(doc);
  JsonArray list = doc.as<JsonArray>();
  for (JsonObject item : list) {
    if (item["sessionId"] == id) return; // มีอยู่แล้ว
  }
  if (list.size() >= MAX_PENDING) list.remove(0); // เต็ม: ทิ้งรายการเก่าสุด (ไม่ควรเกิดในการใช้งานปกติ)
  JsonObject item = list.add<JsonObject>();
  item["sessionId"] = id;
  item["quantity"] = quantity;
  savePending(doc);
}

// ส่งทุกรายการที่ค้าง — ลบออกเมื่อ Server ตอบกลับชัดเจน (สำเร็จ / ข้อมูลผิด / ไม่พบรายการ)
void flushPending() {
  JsonDocument doc;
  loadPending(doc);
  JsonArray list = doc.as<JsonArray>();
  if (list.size() == 0) return;

  bool changed = false;
  for (size_t i = 0; i < list.size();) {
    JsonDocument body;
    body["sessionId"] = list[i]["sessionId"];
    body["quantity"] = list[i]["quantity"];
    JsonDocument response;
    int code = postJson("/api/machine/complete", body, response);
    if (code == 200) {
      Serial.printf("[complete] saved +%d points\n", response["points"].as<int>());
      signalOk();
      list.remove(i);
      changed = true;
    } else if (code == 400 || code == 404 || code == 409) {
      Serial.println("[complete] rejected by server, dropping");
      list.remove(i);
      changed = true;
    } else {
      break; // ต่อ Server ไม่ได้ / 401 / 5xx -> เก็บไว้ลองใหม่รอบหน้า
    }
  }
  if (changed) savePending(doc);
}

// ---------- ขั้นตอนการใช้งาน ----------
void handleScan(const String &qr) {
  if (state != State::Idle) {
    Serial.println("[scan] ignored: session in progress");
    beep(2, 40);
    return;
  }
  Serial.printf("[scan] %s\n", qr.c_str());
  JsonDocument body;
  body["qr"] = qr;
  JsonDocument response;
  int code = postJson("/api/machine/scan", body, response);
  if (code != 200) {
    signalError(); // QR ไม่ถูกต้อง / ใช้ไปแล้ว / ต่อ Server ไม่ได้
    return;
  }
  sessionId = response["sessionId"].as<String>();
  noInterrupts();
  cupPulses = 0;
  interrupts();
  cups = 0;
  sessionStartMs = millis();
  lastCupMs = 0;
  state = State::Collecting;
  setPin(LED_OK_PIN, true);
  signalOk();
  Serial.printf("[session] %s started for %s\n", sessionId.c_str(), response["member"]["shortName"].as<const char *>());
}

void finishSession() {
  setPin(LED_OK_PIN, false);
  if (cups == 0) {
    JsonDocument body;
    body["sessionId"] = sessionId;
    JsonDocument response;
    postJson("/api/machine/cancel", body, response); // ไม่สำเร็จก็ไม่เป็นไร
    Serial.println("[session] cancelled (no cups)");
  } else {
    // บันทึกลง NVS ก่อน แล้วค่อยส่ง -> ไม่หายแม้ไฟดับระหว่างส่ง
    addPending(sessionId, cups);
    Serial.printf("[session] %s finished: %u cups\n", sessionId.c_str(), cups);
    flushPending();
  }
  sessionId = "";
  state = State::Idle;
}

void readScanner() {
  while (Scanner.available()) {
    char c = Scanner.read();
    if (c == '\r' || c == '\n') {
      scanBuffer.trim();
      if (scanBuffer.length() > 0) handleScan(scanBuffer);
      scanBuffer = "";
    } else if (scanBuffer.length() < 128) {
      scanBuffer += c;
    }
  }
}

void updateSession() {
  if (state != State::Collecting) return;
  uint32_t now = millis();

  noInterrupts();
  uint32_t pulses = cupPulses;
  interrupts();
  if (pulses != cups) {
    cups = min<uint32_t>(pulses, MAX_CUPS_PER_SESSION);
    lastCupMs = now;
    beep(1, 30);
    Serial.printf("[cup] %u\n", cups);
  }

  bool donePressed = BUTTON_DONE_PIN >= 0 && digitalRead(BUTTON_DONE_PIN) == LOW;
  bool idleAfterCups = cups > 0 && now - lastCupMs >= CUP_IDLE_FINISH_MS;
  bool timedOut = cups == 0 && now - sessionStartMs >= SESSION_TIMEOUT_MS;
  if (donePressed || idleAfterCups || timedOut || cups >= MAX_CUPS_PER_SESSION) finishSession();
}

// ---------- setup / loop ----------
void setup() {
  Serial.begin(115200);
  Serial.println("\nCupCare machine " MACHINE_ID);

  for (int pin : {LED_OK_PIN, LED_ERROR_PIN, BUZZER_PIN}) {
    if (pin >= 0) {
      pinMode(pin, OUTPUT);
      setPin(pin, false);
    }
  }
  if (BUTTON_DONE_PIN >= 0) pinMode(BUTTON_DONE_PIN, INPUT_PULLUP);
  pinMode(CUP_SENSOR_PIN, CUP_SENSOR_ACTIVE_LOW ? INPUT_PULLUP : INPUT_PULLDOWN);
  attachInterrupt(digitalPinToInterrupt(CUP_SENSOR_PIN), onCupPulse, CUP_SENSOR_ACTIVE_LOW ? FALLING : RISING);

  Scanner.begin(SCANNER_BAUD, SERIAL_8N1, SCANNER_RX_PIN, SCANNER_TX_PIN);
  prefs.begin("cupcare", false);

  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
}

void loop() {
  ensureWifi();
  readScanner();
  updateSession();

  uint32_t now = millis();
  if (state == State::Idle && now - lastRetryMs >= RETRY_INTERVAL_MS) {
    lastRetryMs = now;
    flushPending();
  }
  if (now - lastHeartbeatMs >= HEARTBEAT_INTERVAL_MS && WiFi.status() == WL_CONNECTED) {
    lastHeartbeatMs = now;
    JsonDocument body;
    body["pending"] = prefs.getString("pending", "[]").length() > 2;
    JsonDocument response;
    postJson("/api/machine/heartbeat", body, response);
  }
  delay(5);
}
