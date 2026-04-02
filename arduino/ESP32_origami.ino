// Origami Conveyor Robot - ESP32 Complete Code
// Hardware: ESP32, LED I2C, jumper, 9V→5V/3.3V stepdown, DC motor+relay, 2x MG90S servo, 3x IR sensor, webcam, switch
// Dashboard connect via WiFi WebSocket (TS/Python backend → ESP32)

#include <WiFi.h>
#include <WebSocketsClient.h>
#include <Wire.h>
#include <ESP32Servo.h>

// WiFi (ganti dengan WiFi PC/dashboard)
const char* ssid = "GANTI_WIFI_NAMAMU";
const char* password = "GANTI_PASSWORD";
const char* ws_server = "192.168.1.100";  // IP PC (ipconfig)
const int ws_port = 8080;

WebSocketsClient webSocket;
Servo servo1, servo2;  // MG90S

// Pins sesuai wiring guide sebelumnya
#define IR1_PIN 34    // Conveyor start
#define IR2_PIN 35    // Sorting zone  
#define IR3_PIN 32    // End zone
#define RELAY_MOTOR 27
#define SERVO1_PIN 12
#define SERVO2_PIN 13
#define SWITCH_PIN 14
#define I2C_SDA 23
#define I2C_SCL 22

void setup() {
  Serial.begin(115200);
  Serial.println("🤖 ESP32 Conveyor Robot Boot...");
  
  // Initialize pins
  pinMode(RELAY_MOTOR, OUTPUT); digitalWrite(RELAY_MOTOR, LOW);
  pinMode(SWITCH_PIN, INPUT_PULLUP);
  servo1.attach(SERVO1_PIN);
  servo2.attach(SERVO2_PIN);
  Wire.begin(I2C_SDA, I2C_SCL);
  
  // WiFi connect
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\n✅ WiFi OK: " + WiFi.localIP().toString());
  
  // WebSocket dashboard
  webSocket.begin(ws_server, ws_port, "/ws/robot");
  webSocket.onEvent(wsEvent);
  webSocket.setReconnectInterval(5000);
  Serial.println("🔗 Ready for dashboard commands");
}

void loop() {
  webSocket.loop();
  readSensorsAndSend();
  checkEmergency();
  delay(50);
}

void wsEvent(WStype_t type, uint8_t * payload, size_t length) {
  switch(type) {
    case WStype_CONNECTED:
      Serial.println("✅ Connected to Dashboard WS");
      break;
    case WStype_TEXT: {
      String cmd = String((char *)payload);
      Serial.println("<-- CMD: " + cmd);
      
      if (cmd == "conveyor_on") digitalWrite(RELAY_MOTOR, HIGH);
      if (cmd == "conveyor_off") digitalWrite(RELAY_MOTOR, LOW);
      if (cmd.startsWith("servo1:")) servo1.write(cmd.substring(6).toInt());
