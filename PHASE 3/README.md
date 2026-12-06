# WARDEN — Phase 3: Edge-AI intrusion detection

Phase 3 records the current three-ESP32 UART security-gateway work and the first Edge-AI network-intrusion-detection pipeline.

## Current bench architecture

| Node | Role |
|---|---|
| ESP32 #1 | Legitimate sensor-data sender |
| ESP32 #3 | Inline intruder / attack simulator |
| ESP32 #2 | Receiver, AES-GCM validation, rule-based IDS and Edge-AI inference |

Data path: Sender → Intruder → Receiver. The current demonstrated communication path is UART. CAN/CANopen and Modbus RTU are future integration directions, not interfaces demonstrated by this phase.

## Current work captured

- AES-128-GCM packet authentication/decryption on the receiver.
- Nonce/counter validation and rule-based IDS checks.
- Five attack labels in the experimental Edge-AI pipeline: MITM/forgery, packet flooding, packet drop/jamming, replay and false sensor injection.
- Twenty engineered features covering sensor values, packet timing, packet sequence behaviour and past-five sensor statistics.
- Python feature-engineering, training and inference scripts.
- ESP32 C++ feature builder designed to reproduce the 20-feature schema.
- Initial dataset audit and event-window pseudo-labelling.

## Important validation status

This is an experimental prototype. Event-log-derived attack labels are pseudo-labels, not independent ground truth. The existing normal reference capture was recorded with the intruder in normal passthrough mode, but it overlaps records present in a longer capture and must be deduplicated. Sender-side timestamps must not be assumed equivalent to receiver-side runtime timestamps.

The initial training pipeline needs improvement before its metrics can be treated as generalisation performance: include verified normal examples as all-zero attack targets, preserve capture provenance, and split evaluation data by independent capture session rather than randomly splitting rows from the same run.

The current model's high MITM score during a normal-mode capture remains under investigation. Do not lower thresholds until feature timing, training labels and firmware/runtime feature parity have been checked.

## Directory guide

- `edge_ai_ids/firmware/` — receiver-side feature extraction and gateway firmware.
- `edge_ai_ids/training/` — Python feature engineering, training and inference.
- `edge_ai_ids/docs/` — dataset audit and model-validation notes.
- `edge_ai_ids/data/` — dataset schema and capture manifest template.

## Next milestone

Implement receiver-side CSV logging with receiver `millis()`, packet number, sensor values and authentication/IDS outcomes. Then collect multiple independent normal and attack sessions before retraining and evaluating the model.
