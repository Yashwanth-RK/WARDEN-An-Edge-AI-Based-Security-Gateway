# WARDEN — Phase 3 Handover Guide

This guide is written for a teammate taking over the project. Read it before changing firmware, retraining the model or collecting new data.

## 1. What Phase 3 is

Phase 3 adds an experimental Edge-AI network-intrusion-detection layer to the existing three-ESP32 UART prototype. It does not replace the deterministic receiver IDS. The AI currently reports model flags and scores for investigation; it does not independently trigger HALT.

**Current demonstrated data path:** ESP32 #1 sender → ESP32 #3 inline intruder/pass-through node → ESP32 #2 receiver/security gateway.

CAN/CANopen and Modbus RTU are future integration directions. Do not describe them as implemented in this phase.

## 2. Hardware roles

| Board | Role |
|---|---|
| ESP32 #1 | Legitimate sensor-data sender |
| ESP32 #3 | Inline attacker / passthrough simulator |
| ESP32 #2 | UART receiver, AES-GCM validation, deterministic IDS and Edge-AI inference |

The receiver sketch uses UART2 RX GPIO16 / TX GPIO17 for the data link. Control UART1 uses RX GPIO27 / TX GPIO18. The receiver also uses alert LED GPIO22 and resume button GPIO19. Verify the actual wiring and sender/intruder firmware before powering the setup; these are the receiver sketch's configured pins.

## 3. What is currently implemented

- AES-128-GCM packet authentication/decryption in the receiver.
- Nonce prefix/counter checks and replay-counter validation.
- Deterministic IDS checks for malformed packets, authentication failures, packet rate, sensor bounds, MITM demonstration marker and communication timeout.
- HALT/RESUME control and alert LED handling.
- A 20-feature runtime feature builder for authenticated, parsed sensor packets.
- Five experimental multi-label attack outputs: MITM/forgery, packet flooding, packet drop/jamming, replay and false sensor injection.
- Python feature engineering, Random Forest training and prediction scripts.
- Original sensor/event CSV captures and dataset audit notes.

Important runtime behaviour:
- AI detections are diagnostic only and do not directly call HALT.
- Packets rejected before authentication/decryption do not reach AI inference. For example, replay packets rejected by the receiver's counter check are handled by the deterministic IDS.
- A packet dropped completely cannot be classified at that exact instant by the model; a later sequence gap or communication timeout may expose the loss.
- The AI processes successfully authenticated and parsed sensor packets only.

## 4. Repository map

- [Raw CSV captures](edge_ai_ids/data/raw/) — original sensor captures and IDS event logs. Treat as immutable.
- [Dataset/model audit](edge_ai_ids/docs/DATASET_AND_MODEL_STATUS.md) — overlaps, label provenance and known limitations.
- [Python training scripts](edge_ai_ids/training/src/) — feature engineering, training and prediction.
- [ESP32 feature builder](edge_ai_ids/firmware/) — 20-feature C++ builder.
- [Capture manifest template](edge_ai_ids/data/capture_manifest_template.csv) — metadata template for future sessions.

The large receiver sketch, generated WardenModel.cpp, trained .joblib model and some processed training artifacts are available in the project owner's WARDEN_organized_project_v2.zip package but are not all committed to GitHub yet. See section 9 for the exact upload checklist. Do not assume a clone already contains these missing artifacts.

## 5. Set up a local copy

Install:
- Git
- Arduino IDE 2.x with ESP32 board support
- Python 3.10 or newer
- VS Code (recommended)

Clone the repository:

```bash
git clone https://github.com/Yashwanth-RK/WARDEN-An-Edge-AI-Based-Security-Gateway.git
cd WARDEN-An-Edge-AI-Based-Security-Gateway
```

Before trying to compile the Edge-AI receiver, confirm the complete sketch folder contains all of:
- warden_receiver_edge_ai_v1.ino
- WardenFeatures.cpp and WardenFeatures.h
- WardenModel.cpp and WardenModel.h

Arduino requires the sketch and companion source/header files to be together in the same sketch folder. The large model source is generated C++ inference code; do not substitute a different model file or hand-edit its tree arrays.

## 6. Python training environment

Open a terminal in the Phase 3 training directory:

```bash
cd "PHASE 3/edge_ai_ids/training"
python -m venv .venv
```

Activate it:

Windows PowerShell:
```powershell
.venv\Scripts\Activate.ps1
```

macOS/Linux:
```bash
source .venv/bin/activate
```

Install dependencies:

```bash
python -m pip install -r requirements.txt
```

The current feature-engineering script expects this input file relative to the training directory:

`processed/sensor_records_event_window_pseudolabels.csv`

It is generated/audited in the project package's datasets/processed folder. Ensure that file is copied into the training/processed folder before running:

```bash
python src/feature_engineering.py
python src/train_model.py
python src/predict.py
```

Run these commands from the training directory because the scripts use relative paths. The saved model is written to `models/warden_rf_multilabel.joblib`.

**Do not treat the current training script's random row split or reported metrics as independent-session generalisation.** It must be improved to split by capture session and include verified normal records as all-zero attack targets before any performance claim is made.

## 7. Arduino receiver setup

1. Open `warden_receiver_edge_ai_v1.ino` in Arduino IDE.
2. Keep all .ino/.cpp/.h files together in one sketch folder.
3. Select the correct ESP32 board and receiver COM port.
4. Select a partition with enough application space for the model. The previous build exceeded a standard app partition; for a 4 MB module, the earlier tested recommendation was Huge APP / 3 MB No OTA if available.
5. Verify/compile first. Do not upload if compilation fails or the application exceeds the selected partition.
6. Keep a backup of the known-working receiver firmware.

The model source is large. If it does not fit, retrain/export a smaller forest and re-run parity tests. Do not alter flash size beyond the physical board capacity.

## 8. Known issues and guardrails

- During a user-confirmed normal passthrough capture, the deployed model produced a very high MITM score while the deterministic IDS accepted the sensor reading. This is an unresolved investigation, not yet a confirmed model false positive.
- The normal reference capture (565 records, sender-side SENDER_TX) is also present within the longer flood-total capture. Preserve both originals but deduplicate in processed data.
- Other file overlaps: flood-b1 sensor capture is a subset of flood-total sensor capture; nreplay sensor capture overlaps forged sensor capture.
- Event-log-derived attack windows are pseudo-labels, not independently verified ground truth.
- Unlabelled records are not automatically normal.
- Python feature engineering currently sorts by sender epoch timestamp; the ESP32 uses receiver-side millis() and arrival order. This potential mismatch must be investigated.
- Do not lower the MITM threshold, change attack labels, or connect AI flags to automatic HALT merely to suppress a symptom.

## 9. Remaining handover uploads

The current GitHub tree still needs the following artifacts from the local `WARDEN_organized_project_v2.zip` package:

| Local package path | GitHub destination |
|---|---|
| firmware/esp32_receiver/warden_receiver_edge_ai_v1/warden_receiver_edge_ai_v1.ino | PHASE 3/edge_ai_ids/firmware/ |
| firmware/esp32_receiver/warden_receiver_edge_ai_v1/WardenModel.cpp | PHASE 3/edge_ai_ids/firmware/ |
| firmware/esp32_receiver/warden_receiver_edge_ai_v1/WardenModel.h | PHASE 3/edge_ai_ids/firmware/ |
| firmware/esp32_receiver/warden_receiver_edge_ai_v1/README.md | PHASE 3/edge_ai_ids/firmware/ |
| training/models/warden_rf_multilabel.joblib | PHASE 3/edge_ai_ids/training/models/ |
| training/processed/* | PHASE 3/edge_ai_ids/training/processed/ |
| datasets/processed/* | PHASE 3/edge_ai_ids/data/processed/ |
| datasets/reports/* | PHASE 3/edge_ai_ids/data/reports/ |

Upload the files from the extracted package through GitHub's **Add file → Upload files** interface. Do not upload the ZIP itself as a substitute for the folder contents. Preserve filenames. If GitHub rejects a large model artifact, use Git LFS or attach it to a GitHub Release and document the exact release asset location.

## 10. Next engineering milestones

1. Complete the missing artifact upload in section 9.
2. Add receiver-side CSV logging using receiver millis(), packet number, sensor readings, authentication status and IDS outcome.
3. Collect multiple independent normal sessions and multiple independent sessions for each attack mode/variation.
4. Create a capture manifest for every session (mode, parameters, duration, board/firmware version, date, notes).
5. Rebuild features using the actual packet arrival order and receiver clock.
6. Add verified normal examples with all five attack targets set to zero. Keep unknown rows unlabelled.
7. Split training and test sets by capture session, not random rows.
8. Evaluate per-attack precision, recall, F1, confusion matrices and false-positive rate on independent normal sessions.
9. Compare Python and ESP32 feature vectors on the same packet sequence before deploying a new model.

## 11. Suggested task split for teammates

- **Firmware teammate:** receiver-side CSV logger and Python/C++ feature parity test.
- **Data teammate:** capture manifest, data integrity, deduplication and independent capture collection.
- **ML teammate:** session-based evaluation, normal examples, retraining and model-size reduction.
- **Integration teammate:** verify receiver build size, live inference output and deterministic IDS interaction.

Record every firmware/model change with a commit and update the capture manifest. Keep raw captures immutable.
