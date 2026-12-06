# WARDEN Receiver Firmware — Handover

The receiver firmware for ESP32 #2 is an Arduino sketch. The complete sketch package is stored in a single sketch folder and must remain together.

## Required files

- `warden_receiver_edge_ai_v1.ino`
- `WardenFeatures.cpp`
- `WardenFeatures.h`
- `WardenModel.cpp`
- `WardenModel.h`

The feature builder files are in this folder. The large receiver sketch and generated model source/header are listed in the Phase 3 handover guide as remaining artifact uploads if they are not yet visible in this directory.

## Hardware role and configured pins

ESP32 #2 is the receiver/security gateway. The current sketch configures:
- UART2 data RX GPIO16 and TX GPIO17
- UART1 control RX GPIO27 and TX GPIO18
- Alert LED GPIO22
- Resume button GPIO19

Verify these pins against the actual bench wiring and the sender/intruder sketches before connecting hardware.

## Arduino IDE

1. Install Arduino IDE 2.x and ESP32 board support.
2. Place all five required files in a folder named `warden_receiver_edge_ai_v1`.
3. Open `warden_receiver_edge_ai_v1.ino`.
4. Select the correct ESP32 board and receiver COM port.
5. Select a partition scheme large enough for the generated model. The earlier build exceeded a standard application partition; Huge APP / 3 MB No OTA was the previously recommended option for a 4 MB board where available.
6. Click Verify and confirm the compiled application fits the selected partition before uploading.
7. Keep a backup of the known-working receiver sketch.

Do not set flash size larger than the physical module capacity. If the model does not fit, reduce/retrain the model and regenerate the C++ implementation rather than deleting arbitrary model arrays.

## Security behaviour and guardrails

The AI currently analyses authenticated, parsed sensor packets. AI flags are diagnostic only and do not directly trigger HALT. The deterministic IDS remains responsible for cutoff behaviour.

Packets rejected before successful authentication/decryption do not reach the AI feature builder. Fully dropped packets are not directly classifiable at the instant of loss; a later sequence gap or communication timeout may expose the event.

Do not change AES keys, packet format, deterministic IDS thresholds, or HALT behaviour without coordinating changes across sender, intruder and receiver. Never publish real deployment secrets or production keys in this repository.

## Current debugging priority

A normal passthrough capture produced a very high MITM model score while the deterministic IDS accepted the sensor reading. Investigate:
1. Python/C++ feature order and formulas.
2. Sender timestamp versus receiver millis() timing.
3. Packet arrival ordering and counter resets.
4. Training label provenance and missing clean-normal examples.
5. Independent normal/attack captures.

Do not lower the MITM threshold just to hide the score.
