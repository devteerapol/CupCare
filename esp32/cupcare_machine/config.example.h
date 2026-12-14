// คัดลอกไฟล์นี้เป็น config.h แล้วแก้ค่า (config.h ไม่ถูก commit ขึ้น GitHub เพราะมีรหัสเครื่อง)
#pragma once

// ---------- Wi-Fi (วงเดียวกับเครื่อง Proxmox / router ซิม) ----------
#define WIFI_SSID "your-wifi"
#define WIFI_PASSWORD "your-wifi-password"

// ---------- Server ----------
// ใช้ IP ในวง LAN ของ LXC 100 (ไม่ผ่าน Cloudflare) -> ใช้งานได้แม้เน็ตซิมหลุด
#define SERVER_URL "http://192.168.0.140:3000"

// ได้จากคำสั่ง  cupdash machine-key CC-M01 "ชื่อเครื่อง"  บน LXC Debian
#define MACHINE_ID "CC-M01"
#define MACHINE_KEY "paste-machine-key-here"

// ---------- ขา (GPIO) ----------
// โมดูลสแกน QR แบบ UART (เช่น GM65 / GM805) ตั้งค่าโมดูลให้ส่ง CR หรือ LF ปิดท้ายทุกครั้งที่สแกน
#define SCANNER_RX_PIN 16 // ESP32 RX  <- TX ของโมดูลสแกน
#define SCANNER_TX_PIN 17 // ESP32 TX  -> RX ของโมดูลสแกน
#define SCANNER_BAUD 9600

// เซนเซอร์นับแก้ว (เช่น IR break-beam / IR obstacle) — สัญญาณเป็น LOW เมื่อมีแก้วผ่าน
#define CUP_SENSOR_PIN 27
#define CUP_SENSOR_ACTIVE_LOW true

// อุปกรณ์เสริม: ใส่ -1 ถ้าไม่มี
#define BUTTON_DONE_PIN 26 // ปุ่ม "เสร็จสิ้น" (ต่อลง GND)
#define LED_OK_PIN 5       // IOXESP32+ V2 LED1 ติดเมื่อ LOW ไม่ต่อโหลดเพิ่ม
#define LED_ERROR_PIN 4    // ไฟแดง
#define BUZZER_PIN -1      // buzzer แบบ active

// GPIO จาน, ตาชั่ง, แผ่นเลื่อนและส่วนขยาย จองใน pin_plan.h เท่านั้น
// ดู docs/wiring.html ก่อนต่อสาย ไม่เปิดระบบขับเคลื่อนอัตโนมัติ

// ---------- เวลา (มิลลิวินาที) ----------
#define CUP_DEBOUNCE_MS 400          // แก้ว 1 ใบต้องห่างกันอย่างน้อยเท่านี้ (กันนับซ้ำ)
#define CUP_IDLE_FINISH_MS 8000      // ไม่มีแก้วเพิ่มนานเท่านี้ -> จบรายการอัตโนมัติ
#define SESSION_TIMEOUT_MS 60000     // สแกนแล้วไม่ใส่แก้วเลยนานเท่านี้ -> ยกเลิก
#define MAX_CUPS_PER_SESSION 50      // ต้องไม่เกินค่าที่ server ยอมรับ
#define HTTP_TIMEOUT_MS 5000
#define RETRY_INTERVAL_MS 10000      // ส่งรายการที่ค้างซ้ำทุก 10 วินาที
#define HEARTBEAT_INTERVAL_MS 60000
