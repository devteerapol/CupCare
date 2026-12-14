#pragma once
// CupCare • IOXESP32+ V2 WROOM-32E + BASE32. Include AFTER config.h.
// Reservations only. No pinMode, pulses or actuator power are enabled here.
// CL57T replaces the old crusher. Never enable BTS7960 on the same wiring.
#define TRAY_PUL_PIN         19  // OUT CL57T · PUL
#define TRAY_DIR_PIN         23  // OUT CL57T · DIR
#define TRAY_INDEX_PIN       34  // IN INDEX · ตำแหน่งช่อง
#define TRAY_HOME_PIN        36  // IN HOME · จุดอ้างอิง
#define GATE_STEP_PIN        25  // OUT แผ่นเลื่อน · STEP
#define GATE_DIR_PIN         18  // OUT แผ่นเลื่อน · DIR
#define HX711_CLK_PIN        32  // OUT HX711 · PD_SCK
#define HX711_DATA_PIN       33  // IN HX711 · DOUT
#define IR2_PIN              39  // IN IR2 · ห้องตรวจ
#define RING_DATA_PIN        13  // OUT WS2812 · DIN
#define HMI_TX_PIN           14  // OUT HMI · RX ← TX1
#define HMI_RX_PIN           35  // IN HMI · TX → RX1
#define BUS_SDA_PIN          21  // BUS I²C · SDA
#define BUS_SCL_PIN          22  // BUS I²C · SCL

namespace cupcare_pins {
// MCP23017: A-bank bit numbers on U2. These are NOT ESP32 pin numbers.
namespace gate {
constexpr unsigned i2cAddress = 0x20;
constexpr unsigned openLimitA = 1, closedLimitA = 2, enableNA = 4, faultNA = 5;
constexpr unsigned pulsesPerMotorRev = 400, pulsesPerMm = 25;
static_assert((1u << openLimitA | 1u << closedLimitA | 1u << enableNA | 1u << faultNA) == 0x36u, "Check U2 GPA assignments");
}
constexpr bool okActiveLow = LED_OK_PIN == 5; // LED1 on IOXESP32+ V2
struct Pin { int number; bool drives; bool optional; };
constexpr Pin plan[] = {
  {SCANNER_RX_PIN, false, false},
  {SCANNER_TX_PIN, true, false},
  {CUP_SENSOR_PIN, false, false},
  {BUTTON_DONE_PIN, false, true},
  {LED_OK_PIN, true, true},
  {LED_ERROR_PIN, true, true},
  {TRAY_PUL_PIN, true, false},
  {TRAY_DIR_PIN, true, false},
  {TRAY_INDEX_PIN, false, false},
  {TRAY_HOME_PIN, false, false},
  {GATE_STEP_PIN, true, false},
  {GATE_DIR_PIN, true, false},
  {HX711_CLK_PIN, true, false},
  {HX711_DATA_PIN, false, false},
  {IR2_PIN, false, false},
  {RING_DATA_PIN, true, false},
  {HMI_TX_PIN, true, false},
  {HMI_RX_PIN, false, false},
  {BUS_SDA_PIN, true, false},
  {BUS_SCL_PIN, true, false},
  {BUZZER_PIN, true, true}
};
constexpr bool valid() {
  for (const auto &p : plan) {
    const int n = p.number;
    if (p.optional && n == -1) continue;
    // Only signals routed out on this board. Exclude UART0, flash and boot straps.
    if (n == 5 && LED_OK_PIN == 5) continue;
    // Retain explicitly configured legacy external LED on GPIO2 only.
    if (n == 2 && LED_OK_PIN == 2) continue;
    if (!(n == 4 || n == 13 || n == 14 || (n >= 16 && n <= 19)
          || (n >= 21 && n <= 23) || (n >= 25 && n <= 27)
          || (n >= 32 && n <= 36) || n == 39)) return false;
    if (n >= 34 && (p.drives || n == CUP_SENSOR_PIN || n == BUTTON_DONE_PIN)) return false;
  }
  return true;
}
constexpr bool distinct() {
  constexpr int count = sizeof(plan)/sizeof(plan[0]);
  for (int i=0; i<count; ++i)
    for (int j=0; j<i; ++j)
      if (plan[i].number >= 0 && plan[i].number == plan[j].number) return false;
  return true;
}
static_assert(valid(), "Invalid IOXESP32+ pin or direction. See docs/wiring.html");
static_assert(distinct(), "Duplicate GPIO (including reservations). See pin_plan.h");
} // namespace cupcare_pins
