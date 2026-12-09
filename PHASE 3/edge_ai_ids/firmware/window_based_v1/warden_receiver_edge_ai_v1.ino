
#include <Arduino.h>
#include <mbedtls/gcm.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#include "edge_ids.h"   // [EDGE] window-based Edge-AI IDS (features + ids_model.h inference)

// The earlier per-packet 5x400-tree model (WardenModel / WardenFeatures).
// 0 = not compiled (default). Set to 1 only if both Warden* file pairs are still in the sketch folder.
#define ENABLE_WARDEN_RF 0
#if ENABLE_WARDEN_RF
#include "WardenModel.h"
#include "WardenFeatures.h"
#endif

// =====================================================
// WARDEN RECEIVER - ESP32 #2
// =====================================================

// UART connections
HardwareSerial Link(2);       // Intruder <-> Receiver
HardwareSerial Control(1);    // Receiver -> Sender + UNO

#define DATA_RX_PIN       16
#define DATA_TX_PIN       17

#define CONTROL_RX_PIN    27
#define CONTROL_TX_PIN    18

// Indicators
#define ALERT_LED_PIN     22
#define RESUME_BUTTON_PIN 19

// AES-128 key: MUST MATCH SENDER AND INTRUDER
const uint8_t AES_KEY[16] = {
  0x21, 0x43, 0x65, 0x87,
  0x10, 0x32, 0x54, 0x76,
  0x98, 0xBA, 0xDC, 0xFE,
  0x11, 0x22, 0x33, 0x44
};

// IDS configuration
const uint32_t IDS_CUTOFF_THRESHOLD = 2;
const unsigned long TIMEOUT_MS = 5000;
const unsigned long RATE_WINDOW_MS = 1000;
const int MAX_PACKETS_PER_SECOND = 5;

// Sensor limits
const float MIN_TEMP = 10.0;
const float MAX_TEMP = 50.0;

const float MIN_HUMIDITY = 10.0;
const float MAX_HUMIDITY = 95.0;

// Packet tracking
uint64_t lastSentCounter = 0;
uint64_t lastMitmCounter = 0;

bool sentCounterInitialized = false;
bool mitmCounterInitialized = false;

unsigned long lastPacketTime = 0;
unsigned long rateWindowStart = 0;

int packetsInWindow = 0;

uint32_t alertCount = 0;

bool motorHalted = false;
bool communicationStarted = false;
bool timeoutAlreadyReported = false;

String packetBuffer;

// WARDEN Edge-AI: runs on the receiver after successful AES-GCM authentication.
#if ENABLE_WARDEN_RF
Warden::FeatureBuilder aiFeatureBuilder;
#endif

// =====================================================
// HEX UTILITIES
// =====================================================

int hexValue(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'A' && c <= 'F') return c - 'A' + 10;
  if (c >= 'a' && c <= 'f') return c - 'a' + 10;
  return -1;
}

bool hexToBytes(
  const String &hex,
  uint8_t *output,
  size_t maxLength,
  size_t &outputLength
) {
  if (hex.length() % 2 != 0) return false;

  outputLength = hex.length() / 2;

  if (outputLength > maxLength) return false;

  for (size_t i = 0; i < outputLength; i++) {
    int high = hexValue(hex[i * 2]);
    int low = hexValue(hex[i * 2 + 1]);

    if (high < 0 || low < 0) return false;

    output[i] = (high << 4) | low;
  }

  return true;
}

// =====================================================
// IDS ALERT HANDLER
// =====================================================

void raiseAlert(const String &reason) {
  edgeRecordReason(reason);   // [EDGE] log event for the feature window
  alertCount++;

  Serial.println();
  Serial.println("========== IDS ALERT ==========");
  Serial.print("Reason: ");
  Serial.println(reason);

  Serial.print("Alert count: ");
  Serial.println(alertCount);

  Serial.println("================================");

  digitalWrite(ALERT_LED_PIN, HIGH);

  if (alertCount >= IDS_CUTOFF_THRESHOLD && !motorHalted && !EDGE_LOG_ONLY) {   // [EDGE] cutoff off while collecting data
    sendHalt();
  }
}

// =====================================================
// MOTOR CONTROL
// =====================================================

void sendHalt() {
  motorHalted = true;

  Serial.println();
  Serial.println("[CRITICAL] IDS CUTOFF ACTIVATED");
  Serial.println("[CONTROL] Sending HALT to Sender and UNO");

  Control.println("HALT|VAJRA2026");

  digitalWrite(ALERT_LED_PIN, HIGH);
}

void sendResume() {
  if (!motorHalted) {
    Serial.println("[INFO] Motor is already running");
    return;
  }

  motorHalted = false;
  alertCount = 0;

  Serial.println();
  Serial.println("[CONTROL] RESUME COMMAND SENT");
  Serial.println("[CONTROL] Sender and UNO notified");

  Control.println("RESUME|VAJRA2026");

  digitalWrite(ALERT_LED_PIN, LOW);
}

// =====================================================
// NONCE VALIDATION
//
// Nonce = 4-byte prefix + 8-byte counter
// SENT = 53 45 4E 54
// MITM = 4D 49 54 4D
// =====================================================

bool validateNonce(
  const uint8_t *nonce,
  const char *prefix,
  uint64_t counter
) {
  if (memcmp(nonce, prefix, 4) != 0) {
    return false;
  }

  for (int i = 0; i < 8; i++) {
    uint8_t expected =
      (uint8_t)(counter >> (56 - 8 * i));

    if (nonce[4 + i] != expected) {
      return false;
    }
  }

  return true;
}

// =====================================================
// PACKET PROCESSING
//
// Format:
// SENT|counter|nonce_hex|cipher_hex|tag_hex
// MITM|counter|nonce_hex|cipher_hex|tag_hex
// =====================================================

void processPacket(String packet) {

  packet.trim();

  if (packet.length() == 0) return;

  Serial.println();
  Serial.println("[PACKET RECEIVED]");

  String fields[5];
  int fieldIndex = 0;
  int start = 0;

  for (int i = 0; i <= packet.length(); i++) {
    if (i == packet.length() || packet[i] == '|') {

      if (fieldIndex >= 5) {
        raiseAlert("Malformed packet");
        return;
      }

      fields[fieldIndex++] =
        packet.substring(start, i);

      start = i + 1;
    }
  }

  if (fieldIndex != 5) {
    raiseAlert("Invalid packet field count");
    return;
  }

  String packetType = fields[0];

  if (packetType != "SENT" && packetType != "MITM") {
    raiseAlert("Unknown packet source");
    return;
  }

  // Parse counter
  char *endPointer;
  uint64_t counter = strtoull(
    fields[1].c_str(),
    &endPointer,
    10
  );

  if (fields[1].length() == 0 ||
      *endPointer != '\0') {
    raiseAlert("Invalid packet counter");
    return;
  }

  // Decode nonce, ciphertext and tag
  uint8_t nonce[12];
  uint8_t ciphertext[256];
  uint8_t tag[16];
  uint8_t plaintext[257];

  size_t nonceLength = 0;
  size_t cipherLength = 0;
  size_t tagLength = 0;

  if (!hexToBytes(
        fields[2], nonce, sizeof(nonce), nonceLength)) {
    raiseAlert("Invalid nonce encoding");
    return;
  }

  if (!hexToBytes(
        fields[3], ciphertext,
        sizeof(ciphertext), cipherLength)) {
    raiseAlert("Invalid ciphertext encoding");
    return;
  }

  if (!hexToBytes(
        fields[4], tag, sizeof(tag), tagLength)) {
    raiseAlert("Invalid authentication tag encoding");
    return;
  }

  if (nonceLength != 12 || tagLength != 16 ||
      cipherLength == 0) {
    raiseAlert("Invalid cryptographic packet length");
    return;
  }

  // Replay detection
  bool isMitm = (packetType == "MITM");

  if (isMitm) {
    if (mitmCounterInitialized &&
        counter <= lastMitmCounter) {
      raiseAlert("MITM packet replay detected");
      return;
    }
  } else {
    if (sentCounterInitialized &&
        counter <= lastSentCounter) {
      raiseAlert("Sender packet replay detected");
      return;
    }
  }

  // Validate nonce prefix and counter
  const char *expectedPrefix =
    isMitm ? "MITM" : "SENT";

  if (!validateNonce(
        nonce, expectedPrefix, counter)) {
    raiseAlert("Nonce validation failed");
    return;
  }

  // AES-GCM authentication and decryption
  mbedtls_gcm_context ctx;
  mbedtls_gcm_init(&ctx);

  int result = mbedtls_gcm_setkey(
    &ctx,
    MBEDTLS_CIPHER_ID_AES,
    AES_KEY,
    128
  );

  if (result == 0) {
    result = mbedtls_gcm_auth_decrypt(
      &ctx,
      cipherLength,
      nonce,
      nonceLength,
      NULL,
      0,
      tag,
      tagLength,
      ciphertext,
      plaintext
    );
  }

  mbedtls_gcm_free(&ctx);

  if (result != 0) {
    raiseAlert("AES-GCM authentication FAILED");
    return;
  }

  plaintext[cipherLength] = '\0';

  // [EDGE] sequence gap (missing counters) for the feature window
  uint32_t edgeGap = 0;
  {
    bool init = isMitm ? mitmCounterInitialized : sentCounterInitialized;
    uint64_t last = isMitm ? lastMitmCounter : lastSentCounter;
    if (init && counter > last + 1) edgeGap = (uint32_t)(counter - last - 1);
  }

  // Update replay counters only after authentication
  if (isMitm) {
    lastMitmCounter = counter;
    mitmCounterInitialized = true;
  } else {
    lastSentCounter = counter;
    sentCounterInitialized = true;
  }

  communicationStarted = true;
  lastPacketTime = millis();
  timeoutAlreadyReported = false;

  Serial.println("[AUTH OK] AES-GCM authentication successful");

  Serial.print("Source: ");
  Serial.println(packetType);

  Serial.print("Counter: ");
  Serial.println((unsigned long long)counter);

  Serial.print("Decrypted payload: ");
  Serial.println((char *)plaintext);

  // Parse sensor readings
  float temperature;
  float humidity;
  int vibration;

  char *tempField = strstr((char *)plaintext, "TEMP=");
  char *humField = strstr((char *)plaintext, "HUM=");
  char *vibField = strstr((char *)plaintext, "VIB=");

  if (!tempField || !humField || !vibField) {
    raiseAlert("Invalid sensor payload");
    return;
  }

  if (sscanf(
        (char *)plaintext,
        "TEMP=%f,HUM=%f,VIB=%d",
        &temperature,
        &humidity,
        &vibration
      ) != 3) {
    raiseAlert("Sensor payload parsing failed");
    return;
  }

  edgeRecordOk(temperature, humidity, vibration, edgeGap);   // [EDGE]

  Serial.println();
  Serial.println("------ SENSOR DATA ------");

  Serial.print("Temperature: ");
  Serial.print(temperature);
  Serial.println(" C");

  Serial.print("Humidity: ");
  Serial.print(humidity);
  Serial.println(" %");

  Serial.print("Vibration ADC: ");
  Serial.println(vibration);

  Serial.println("-------------------------");

#if ENABLE_WARDEN_RF
  // =====================================================
  // WARDEN EDGE-AI INFERENCE
  // Uses only authenticated, successfully parsed sensor packets.
  // AI detections are logged separately; they do not directly
  // trigger HALT until the model is validated on live traffic.
  // =====================================================

  float aiFeatures[Warden::FEATURE_COUNT];
  const uint32_t aiTimestampMs = millis();
  const int32_t aiPacketNumber = (int32_t)(uint32_t)counter;

  aiFeatureBuilder.build(
    temperature,
    humidity,
    (float)vibration,
    aiTimestampMs,
    aiPacketNumber,
    aiFeatures
  );

  Warden::Prediction aiResult;
  Warden::predict(aiFeatures, aiResult);

  Serial.println();
  Serial.println("========== WARDEN EDGE-AI ==========");

  bool anyAiDetection = false;
  for (uint8_t i = 0; i < Warden::ATTACK_COUNT; ++i) {
    Serial.print(Warden::attackName(i));
    Serial.print(": ");
    Serial.print(aiResult.detected[i] ? "MODEL FLAG" : "not flagged");
    Serial.print(" | score=");
    Serial.print(aiResult.confidence[i], 3);
    Serial.print(" | positive trees=");
    Serial.print(aiResult.positiveVotes[i]);
    Serial.println("/400");

    if (aiResult.detected[i]) anyAiDetection = true;
  }

  if (anyAiDetection) {
    Serial.println("[AI] One or more attack classes flagged.");
  } else {
    Serial.println("[AI] No attack class flagged for this packet.");
  }

  Serial.println("====================================");
#endif

  // Rate detection
  unsigned long now = millis();

  if (now - rateWindowStart >= RATE_WINDOW_MS) {
    rateWindowStart = now;
    packetsInWindow = 0;
  }

  packetsInWindow++;

  if (packetsInWindow > MAX_PACKETS_PER_SECOND) {
    raiseAlert("Packet flooding detected");
  }

  // Sensor anomaly detection
  if (temperature < MIN_TEMP ||
      temperature > MAX_TEMP) {
    raiseAlert("Temperature anomaly");
  }

  if (humidity < MIN_HUMIDITY ||
      humidity > MAX_HUMIDITY) {
    raiseAlert("Humidity anomaly");
  }

  // Controlled MITM demonstration marker
  if (isMitm) {
    raiseAlert("MITM demonstration packet");
  }

  if (temperature >= MIN_TEMP &&
      temperature <= MAX_TEMP &&
      humidity >= MIN_HUMIDITY &&
      humidity <= MAX_HUMIDITY &&
      !isMitm &&
      packetsInWindow <= MAX_PACKETS_PER_SECOND) {

    Serial.println("[ACCEPTED] Normal sensor reading");
  }
}

// =====================================================
// UART PACKET RECEPTION
// =====================================================

void readIncomingPackets() {

  while (Link.available()) {

    char c = (char)Link.read();

    if (c == '\n') {

      if (packetBuffer.length() > 0) {
        processPacket(packetBuffer);
        packetBuffer = "";
      }

    } else if (c != '\r') {

      if (packetBuffer.length() < 700) {
        packetBuffer += c;
      } else {
        packetBuffer = "";
        raiseAlert("UART packet buffer overflow");
      }
    }
  }
}

// =====================================================
// MANUAL CONTROL
// =====================================================

void readManualCommands() {

  while (Serial.available()) {

    char command = Serial.read();

    if (command == 'H' || command == 'h') {
      sendHalt();
    }

    else if (command == 'R' || command == 'r') {
      sendResume();
    }
  }
}

// =====================================================
// PHYSICAL RESUME BUTTON
// =====================================================

void readResumeButton() {

  // Debounced, fires on EVERY press (the old version latched after the first press until reboot)
  static bool lastReading = HIGH;
  static bool stableState = HIGH;
  static unsigned long lastChange = 0;

  bool reading = digitalRead(RESUME_BUTTON_PIN);

  if (reading != lastReading) {
    lastChange = millis();
    lastReading = reading;
  }

  if (millis() - lastChange > 50 && reading != stableState) {
    stableState = reading;

    if (stableState == LOW) {
      sendResume();
    }
  }
}

// =====================================================
// COMMUNICATION TIMEOUT
// =====================================================

void checkCommunicationTimeout() {

  if (!communicationStarted || motorHalted) {
    return;
  }

  if (!timeoutAlreadyReported &&
      millis() - lastPacketTime > TIMEOUT_MS) {

    timeoutAlreadyReported = true;

    raiseAlert("Sensor communication timeout");
  }
}

// =====================================================
// SETUP
// =====================================================

void setup() {

  Serial.begin(115200);
  delay(1000);

  Link.begin(
    9600,
    SERIAL_8N1,
    DATA_RX_PIN,
    DATA_TX_PIN
  );

  Control.begin(
    9600,
    SERIAL_8N1,
    CONTROL_RX_PIN,
    CONTROL_TX_PIN
  );

  pinMode(ALERT_LED_PIN, OUTPUT);
  pinMode(RESUME_BUTTON_PIN, INPUT_PULLUP);

  digitalWrite(ALERT_LED_PIN, LOW);

  rateWindowStart = millis();

  Serial.println();
  Serial.println("==================================");
  Serial.println(" WARDEN RECEIVER + EDGE IDS + EDGE AI");
  Serial.println("==================================");

  Serial.println("UART2 RX: GPIO16 from Intruder");
  Serial.println("UART1 TX: GPIO18 to Sender and UNO");
  Serial.println("Control RX: GPIO27");
  Serial.println("Alert LED: GPIO22");
  Serial.println("Resume button: GPIO19");

  Serial.println();
  Serial.println("Manual commands:");
  Serial.println("H = HALT");
  Serial.println("R = RESUME");

  Serial.println();
#if ENABLE_WARDEN_RF
  Serial.println("[EDGE-AI] Random Forest model initialized");
#endif
  edgeSetup();   // [EDGE]
  Serial.println("[SYSTEM READY]");
  Serial.println("Waiting for encrypted packets...");
}

// =====================================================
// MAIN LOOP
// =====================================================

void loop() {

  readIncomingPackets();

  readManualCommands();

  readResumeButton();

  checkCommunicationTimeout();

  edgeTick(communicationStarted);   // [EDGE]

  delay(2);
}
