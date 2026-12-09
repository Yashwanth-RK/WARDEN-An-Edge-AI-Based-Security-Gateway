# WARDEN Receiver + Edge AI v1

## Scope and hardware

This is the Phase 3 receiver-software update for ESP32 #2. **It does not introduce or require a hardware change from Phase 2.** Keep the existing Phase 2 three-ESP32 UART arrangement, sensors, wiring, motor-control path and power setup. Refer to the repository's Phase 2 hardware documents for physical connections; this README documents firmware behaviour only.

The sketch preserves the supplied receiver's UART, AES-GCM authentication/decryption, replay/rate/sensor checks, LED, halt/resume and control UART logic, and adds Random Forest inference after a packet has passed AES-GCM authentication and sensor-payload parsing.

## Files in this Arduino sketch folder

- `warden_receiver_edge_ai_v1.ino`
- `WardenModel.h`
- `WardenModel.cpp`
- `WardenFeatures.h`
- `WardenFeatures.cpp`

Open `warden_receiver_edge_ai_v1.ino` in Arduino IDE. Keep all companion `.h/.cpp` files in the same sketch folder.

## What the AI currently does

For each successfully authenticated and parsed packet, it builds 20 runtime features and prints five model outputs:
- MITM forgery
- packet flooding
- packet drop/jamming
- replay
- false sensor injection

AI flags are logged only. They do not currently call `raiseAlert()` or trigger motor HALT. The existing deterministic IDS rules still control HALT. This is deliberate because the model is a first prototype trained from event-window pseudo-labels and has not been validated on independent live sessions.

## Important limitations

1. The existing receiver rejects non-increasing counters before AES-GCM decryption. Such rejected replay packets do not reach the AI feature builder; the receiver's existing replay rule detects them.
2. A packet dropped entirely cannot be directly classified at that instant; the existing communication timeout can detect loss of communication. Sequence gaps are available to the model when a later authenticated packet arrives.
3. The model is evaluated only on authenticated, correctly parsed sensor packets. Invalid tags, malformed packets and unknown sources remain handled by the original receiver IDS.
4. `millis()` is used for inter-arrival timing. The training/test feature builder uses capture time differences; actual live distribution may differ. Validate before using AI scores as an automated safety cutoff.
5. The exported model is large. A previous compile exceeded a standard application partition. On a 4 MB ESP32, select a compatible larger app partition such as Huge APP / 3 MB No OTA if offered. Do not set flash size beyond the physical module capacity. Verify the actual build size before upload. If it still does not fit, reduce/retrain the forest.
6. The sketch assumes the same ESP32 pin mapping and packet format as the supplied Phase 2 receiver. Check pin definitions against the Phase 2 hardware documentation; do not rewire based on this software update alone.

## Before upload

- Back up the known-working Phase 2 receiver sketch.
- Select the existing receiver ESP32 board and COM port.
- Keep the Phase 2 physical wiring unchanged.
- Choose a partition scheme with enough application space.
- Click Verify first. Do not upload unless compilation succeeds and the application fits.

## Alternative receiver: window-based Edge-AI v1

A second receiver implementation is maintained separately at [`window_based_v1/`](window_based_v1/). It is not a replacement for the original per-packet model above.

Files in that folder:
- `window_based_v1/warden_receiver_edge_ai_v1.ino`
- `window_based_v1/edge_ids.h`
- `window_based_v1/ids_model.h`

This implementation uses a 16-feature rolling event window (`EDGE_WIN_MS = 10000`) and runs inference every 2 seconds (`EDGE_STEP_MS = 2000`). Its generated emlearn model predicts one of five classes. The per-packet implementation documented above uses 20 features and five independent binary outputs.

Open the sketch from the `window_based_v1` folder in Arduino IDE and keep its three files together. Its `edge_ids.h` defaults to `EDGE_LOG_ONLY = 0`; set it to `1` only for data collection when the automatic IDS cutoff must be suppressed. Rule-based alerts remain active.

Both implementations reuse the Phase 2 hardware and wiring. The new implementation is a separate candidate; do not treat its different feature schema or class outputs as interchangeable with the earlier model. Verify compilation, live feature parity, detection quality and false-positive rate on independent capture sessions before choosing a production/demo default.

