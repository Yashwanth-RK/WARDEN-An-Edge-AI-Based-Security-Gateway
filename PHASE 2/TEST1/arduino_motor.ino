#include <Arduino.h>
#include <SoftwareSerial.h>

// ESP32 Receiver GPIO18 TX -> UNO D10 RX
SoftwareSerial receiverLink(10, 11);

#define STEP_PIN 3
#define DIR_PIN  4
#define EN_PIN   5

const unsigned int STEP_DELAY_US = 800;
const unsigned int STEPS_PER_REV = 200;

const char *HALT_COMMAND = "HALT|VAJRA2026";
const char *RESUME_COMMAND = "RESUME|VAJRA2026";

bool motorRunning = true;
bool direction = HIGH;

unsigned int stepsInCurrentRevolution = 0;
String commandBuffer;

void processCommand(String command) {
  command.trim();

  if (command == HALT_COMMAND) {
    motorRunning = false;

    digitalWrite(STEP_PIN, LOW);
    digitalWrite(EN_PIN, LOW);

    Serial.println("[HALT] Motor stopped; holding position.");
  }
  else if (command == RESUME_COMMAND) {
    motorRunning = true;
    Serial.println("[RESUME] Motor restarted.");
  }
  else if (command.length() > 0) {
    Serial.print("[UNKNOWN COMMAND] ");
    Serial.println(command);
  }
}

void readReceiver() {
  while (receiverLink.available()) {
    char c = (char)receiverLink.read();

    if (c == '\n') {
      processCommand(commandBuffer);
      commandBuffer = "";
    }
    else if (c != '\r') {
      if (commandBuffer.length() < 80) {
        commandBuffer += c;
      } else {
        commandBuffer = "";
      }
    }
  }
}

void setup() {
  Serial.begin(115200);
  receiverLink.begin(9600);

  pinMode(STEP_PIN, OUTPUT);
  pinMode(DIR_PIN, OUTPUT);
  pinMode(EN_PIN, OUTPUT);

  digitalWrite(STEP_PIN, LOW);
  digitalWrite(DIR_PIN, direction);
  digitalWrite(EN_PIN, LOW);

  Serial.println("WARDEN UNO MOTOR CONTROLLER READY");
  Serial.println("Listening for HALT / RESUME on D10");
}

void loop() {
  readReceiver();

  if (!motorRunning) {
    delay(2);
    return;
  }

  digitalWrite(DIR_PIN, direction);

  digitalWrite(STEP_PIN, HIGH);
  delayMicroseconds(STEP_DELAY_US);

  readReceiver();

  digitalWrite(STEP_PIN, LOW);
  delayMicroseconds(STEP_DELAY_US);

  readReceiver();

  if (motorRunning) {
    stepsInCurrentRevolution++;

    if (stepsInCurrentRevolution >= STEPS_PER_REV) {
      stepsInCurrentRevolution = 0;
      direction = !direction;

      Serial.println("[MOTOR] Direction toggled");
    }
  }
}