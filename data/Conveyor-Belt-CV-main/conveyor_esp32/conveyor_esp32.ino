/*
 * CONVEYOR BELT SHAPE SORTER — ESP32
 * Fix: IR#3 trigger scan, servo#2 arah dalam,
 *      state machine non-blocking
 *
 * PROTOKOL SERIAL:
 * ESP32 → Python : "SCAN"  (minta klasifikasi)
 * Python → ESP32 : 'K','B','L','X'
 */

#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <ESP32Servo.h>

// ── PIN ──────────────────────────────────────
const int PIN_IR3    = 32;   // IR #3 — zona kamera (BARU)
const int PIN_IR1    = 34;  // IR #1 — zona square
const int PIN_IR2    = 35;  // IR #2 — zona star
const int PIN_SERVO1 = 18;
const int PIN_SERVO2 = 19;
const int PIN_RELAY  = 25;
const int LED_K      = 27;  // hijau  = square
const int LED_B      = 26;  // merah  = star
const int LED_L      = 33;  // biru   = circle

// ── RELAY ────────────────────────────────────
#define BELT_JALAN LOW
#define BELT_STOP  HIGH

// ── SERVO KONFIGURASI ────────────────────────
// Servo #1 (Square) — push ke kanan
#define SERVO1_IDLE  0
#define SERVO1_PUSH  180

// Servo #2 (Star) — push ke DALAM
// Kalau masih salah arah: tukar IDLE dan PUSH
#define SERVO2_IDLE  0     // <-- idle di 0
#define SERVO2_PUSH  180   // <-- push ke dalam = 180

// ── IR ───────────────────────────────────────
#define IR_THRESHOLD  2500
#define IR_CONFIRM    3

// ── TIMING ───────────────────────────────────
#define SERVO_STEP_MS     10
#define HOLD_PUSH_MS      600
#define BELT_RESUME_MS    800
#define CIRCLE_PASS_MS    3500
#define SCAN_TIMEOUT_MS   12000  // max tunggu Python

// ── STATE MACHINE ─────────────────────────────
typedef enum {
  STATE_IDLE,
  STATE_WAIT_SCAN,    // belt stop, tunggu Python
  STATE_MOVE_TO_IR,   // belt jalan menuju IR1/IR2
  STATE_SORT_SQUARE,
  STATE_SORT_STAR,
  STATE_CIRCLE_WAIT
} State;

State state = STATE_IDLE;

// ── VARIABEL ──────────────────────────────────
int  targetSekarang = 0;
int  countK = 0, countB = 0, countL = 0;
unsigned long timerMulai   = 0;
unsigned long servoTimer1  = 0;
unsigned long servoTimer2  = 0;
int  servoPos  = 0;
bool fasepush  = true;

LiquidCrystal_I2C lcd(0x27, 16, 2);
Servo s1, s2;

// ─────────────────────────────────────────────
void refreshLCD(String msg) {
  lcd.clear();
  lcd.setCursor(0, 0);
  char buf[17];
  sprintf(buf, "K:%02d B:%02d L:%02d", countK, countB, countL);
  lcd.print(buf);
  lcd.setCursor(0, 1);
  if (msg.length() > 16) msg = msg.substring(0, 16);
  lcd.print(msg);
}

bool adaObjekIR(int pin) {
  int n = 0;
  for (int i = 0; i < IR_CONFIRM; i++) {
    if (analogRead(pin) < IR_THRESHOLD) n++;
    delay(4);
  }
  return n >= 2;
}

void matikanLED() {
  digitalWrite(LED_K, LOW);
  digitalWrite(LED_B, LOW);
  digitalWrite(LED_L, LOW);
}

void resetAll() {
  targetSekarang = 0;
  fasepush       = true;
  matikanLED();
  s1.write(SERVO1_IDLE);
  s2.write(SERVO2_IDLE);
  digitalWrite(PIN_RELAY, BELT_JALAN);
  state = STATE_IDLE;
  refreshLCD("BELT RUNNING");
  Serial.println("[STATE] IDLE");
}

// Gerak servo smooth non-blocking
// Kembalikan true kalau sudah sampai tujuan
bool gerakServo(Servo &sv, int ke, int &pos, unsigned long &tmr) {
  if (millis() - tmr < SERVO_STEP_MS) return false;
  tmr = millis();
  if (pos < ke)      { pos += 2; if (pos >= ke) pos = ke; }
  else if (pos > ke) { pos -= 2; if (pos <= ke) pos = ke; }
  sv.write(pos);
  return pos == ke;
}

unsigned long lastScanTime = 0;
#define SCAN_COOLDOWN_MS 8000  // min jeda antar scan

// ─────────────────────────────────────────────
void setup() {
  Serial.begin(115200);
  Serial.println("=== CONVEYOR SORTER BOOT ===");

  pinMode(PIN_RELAY, OUTPUT);
  digitalWrite(PIN_RELAY, BELT_JALAN);

  pinMode(LED_K, OUTPUT);
  pinMode(LED_B, OUTPUT);
  pinMode(LED_L, OUTPUT);
  matikanLED();

  Wire.begin(21, 22);
  lcd.init();
  lcd.backlight();

  ESP32PWM::allocateTimer(0);
  ESP32PWM::allocateTimer(1);
  s1.attach(PIN_SERVO1, 500, 2400);
  s2.attach(PIN_SERVO2, 500, 2400);
  s1.write(SERVO1_IDLE);
  s2.write(SERVO2_IDLE);
  delay(500);

  // Boot indicator
  for (int i = 0; i < 3; i++) {
    digitalWrite(LED_K, HIGH);
    digitalWrite(LED_B, HIGH);
    digitalWrite(LED_L, HIGH);
    delay(120); matikanLED(); delay(120);
  }

  refreshLCD("BELT RUNNING");
  Serial.println("[STATE] IDLE, belt jalan");
}

// ─────────────────────────────────────────────
void loop() {

  // ── TERIMA PERINTAH DARI PYTHON ──
  if (Serial.available() > 0) {
    char cmd = Serial.read();
    Serial.print("[RX] "); Serial.println(cmd);

    if (state == STATE_WAIT_SCAN) {
      switch (cmd) {
        case 'K':
          targetSekarang = 1;
          digitalWrite(LED_K, HIGH);
          digitalWrite(PIN_RELAY, BELT_JALAN);
          state = STATE_MOVE_TO_IR;
          refreshLCD("TARGET:SQUARE");
          Serial.println("ACK_K");
          break;
        case 'B':
          targetSekarang = 2;
          digitalWrite(LED_B, HIGH);
          digitalWrite(PIN_RELAY, BELT_JALAN);
          state = STATE_MOVE_TO_IR;
          refreshLCD("TARGET:STAR");
          Serial.println("ACK_B");
          break;
        case 'L':
          targetSekarang = 3;
          digitalWrite(LED_L, HIGH);
          digitalWrite(PIN_RELAY, BELT_JALAN);
          state = STATE_CIRCLE_WAIT;
          timerMulai = millis();
          refreshLCD("CIRCLE PASS");
          Serial.println("ACK_L");
          break;
      }
    }
    if (cmd == 'X') resetAll();
  }

  // ── STATE MACHINE ──
  switch (state) {

    case STATE_IDLE:
      if (adaObjekIR(PIN_IR3)) {
        // Cek cooldown — cegah trigger berulang
        if (millis() - lastScanTime > SCAN_COOLDOWN_MS) {
          Serial.println("[IR3] Objek! Belt stop → scan");
          digitalWrite(PIN_RELAY, BELT_STOP);
          state = STATE_WAIT_SCAN;
          timerMulai  = millis();
          lastScanTime = millis();  // catat waktu scan
          refreshLCD("SCANNING...");
          Serial.println("SCAN");
        }
        // Kalau masih dalam cooldown, abaikan IR3
      }
      break;

    case STATE_WAIT_SCAN:
      // Timeout kalau Python tidak respon
      if (millis() - timerMulai > SCAN_TIMEOUT_MS) {
        Serial.println("[TIMEOUT] Python tidak respon");
        resetAll();
      }
      break;

    case STATE_MOVE_TO_IR:
      if (targetSekarang == 1 && adaObjekIR(PIN_IR1)) {
        Serial.println("[IR1] Square terdeteksi");
        digitalWrite(PIN_RELAY, BELT_STOP);
        servoPos = SERVO1_IDLE;
        fasepush  = true;
        servoTimer1 = millis();
        timerMulai  = millis();
        state = STATE_SORT_SQUARE;
        refreshLCD("PUSH SQUARE");
      }
      else if (targetSekarang == 2 && adaObjekIR(PIN_IR2)) {
        Serial.println("[IR2] Star terdeteksi");
        digitalWrite(PIN_RELAY, BELT_STOP);
        servoPos = SERVO2_IDLE;
        fasepush  = true;
        servoTimer2 = millis();
        timerMulai  = millis();
        state = STATE_SORT_STAR;
        refreshLCD("PUSH STAR");
      }
      break;

    case STATE_SORT_SQUARE: {
      static bool hitungDone = false;
      if (fasepush) {
        if (gerakServo(s1, SERVO1_PUSH, servoPos, servoTimer1)) {
          fasepush    = false;
          timerMulai = millis();
          hitungDone = false;
        }
      } else {
        if (millis() - timerMulai >= HOLD_PUSH_MS) {
          if (gerakServo(s1, SERVO1_IDLE, servoPos, servoTimer1)) {
            if (!hitungDone) {
              countK++; hitungDone = true;
              Serial.println("[COUNT] K=" + String(countK));
            }
            delay(BELT_RESUME_MS);
            resetAll();
          }
        }
      }
      break;
    }

    case STATE_SORT_STAR: {
      static bool hitungDone2 = false;
      if (fasepush) {
        if (gerakServo(s2, SERVO2_PUSH, servoPos, servoTimer2)) {
          fasepush    = false;
          timerMulai = millis();
          hitungDone2 = false;
        }
      } else {
        if (millis() - timerMulai >= HOLD_PUSH_MS) {
          if (gerakServo(s2, SERVO2_IDLE, servoPos, servoTimer2)) {
            if (!hitungDone2) {
              countB++; hitungDone2 = true;
              Serial.println("[COUNT] B=" + String(countB));
            }
            delay(BELT_RESUME_MS);
            resetAll();
          }
        }
      }
      break;
    }

    case STATE_CIRCLE_WAIT:
      if (millis() - timerMulai >= CIRCLE_PASS_MS) {
        countL++;
        Serial.println("[COUNT] L=" + String(countL));
        resetAll();
      }
      break;
  }
}