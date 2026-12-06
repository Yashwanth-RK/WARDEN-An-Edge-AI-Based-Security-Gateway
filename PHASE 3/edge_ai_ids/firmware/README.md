# WARDEN Receiver + Edge AI v1

This is a merged receiver sketch for ESP32 #2. It preserves the supplied receiver's UART, AES-GCM authentication/decryption, replay/rate/sensor checks, LED, halt/resume and control UART logic, and adds the Random Forest inference after a packet has passed AES-GCM authentication and sensor-payload parsing.

## Files in this Arduino sketch folder
- `warden_receiver_edge_ai_v1.ino`
- `WardenModel.h`
- `WardenModel.cpp`
- `WardenFeatures.h`
- `WardenFeatures.cpp`

Open `warden_receiver_edge_ai_v1.ino` in Arduino IDE. Keep all four `.h/.cpp` files in the same sketch folder.

## What the AI currently does
For each successfully authenticated and parsed packet, it builds the 20 runtime features and prints five model outputs:
- MITM forgery
- packet flooding
- packet drop/jamming
- replay
- false sensor injection

AI flags are logged only. They do not currently call `raiseAlert()` or trigger the motor HALT. The receiver's existing deterministic IDS rules still control HALT. This is deliberate because the model is a first prototype trained from event-window pseudo-labels and has not been validated on independent live sessions.

## Important limitations
1. The existing receiver rejects non-increasing counters before AES-GCM decryption. Such rejected replay packets do not reach the AI feature builder; the receiver's existing replay rule detects them.
2. A packet that is dropped entirely cannot be directly classified at that instant; the existing communication timeout can detect loss of communication. Sequence gaps are available to the model when a later authenticated packet arrives.
3. The model is evaluated only on authenticated, correctly parsed sensor packets. Invalid tags, malformed packets and unknown sources remain handled by the original receiver IDS.
4. `millis()` is used for inter-arrival timing. The training/test feature builder uses time differences; actual live distribution may differ. Validate before using AI scores as an automated safety cutoff.
5. The exported model is large. Your previous compile showed 2,490,064 bytes against a 1,310,720-byte application partition (189%). Select a compatible larger app partition such as `Huge APP (3MB No OTA)` if your ESP32 has 4MB flash and the board package offers it. Do not change flash size beyond the physical module capacity. Then compile and inspect the reported app size. If it still does not fit, the forest must be reduced/retrained; do not upload an oversized build.
6. This sketch assumes the same ESP32 pin mapping and packet format as the supplied `RECEIVER(1).ino`.

## Before upload
- Select the actual receiver ESP32 board and its COM port.
- Choose a partition scheme with enough application space (for 4MB flash, try Huge APP / 3MB No OTA).
- Click Verify first. Do not upload unless compilation succeeds and the application fits.
- Keep a backup of the original receiver sketch.
