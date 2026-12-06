# WARDEN — Phase 3 Handover Guide

This guide is for teammates continuing Phase 3. Read it before changing firmware, retraining the model or collecting new data.

## 1. Phase 3 scope — software/AI extension, not a hardware redesign

**There are no hardware updates from Phase 2 in the current Phase 3 implementation.** Phase 3 reuses the same bench hardware, boards, sensors, UART links, motor-control demonstration and wiring documented for Phase 2. Do not order or add hardware for the current Edge-AI work unless the team formally approves and documents a future change.

Phase 3 work is limited to the receiver-side software/firmware integration, runtime feature extraction, Edge-AI inference, dataset preparation, model training/evaluation and documentation.

The demonstrated data path remains:

`ESP32 #1 sender → ESP32 #3 inline intermediary/intruder → ESP32 #2 receiver/security gateway`

The existing receiver-to-Arduino UNO/A4988 motor-control path remains the Phase 2 arrangement. Phase 3 does not claim a new actuator or new wiring.

CAN/CANopen and Modbus RTU over RS-485 are future integration directions, not implemented interfaces in this phase.

## 2. Hardware reference — reuse Phase 2

| Existing Phase 2 component | Existing role |
|---|---|
| ESP32 #1 | Legitimate sensor-data sender |
| ESP32 #3 | Inline intermediary / attacker simulator |
| ESP32 #2 | UART receiver, AES-GCM validation, deterministic IDS and Edge-AI inference |
| Existing sensor modules | Continue supplying the same telemetry as Phase 2 |
| Arduino UNO | Existing motor-control demonstration |
| A4988 and stepper motor | Existing actuator demonstration |
| Existing power, USB and UART wiring | Retained; no Phase 3 redesign |

Use the repository's Phase 2 hardware documentation as the authority for physical connections:
- [Hardware documentation index](../docs/hardware/README.md)
- [Pin configuration](../docs/hardware/pin_configuration.md)
- [Power distribution](../docs/hardware/power_distribution.md)
- [Overall circuit topology](../docs/hardware/circuit_diagram.md)
- [Sender circuit](../docs/hardware/sender_circuit.md)
- [Communication circuit](../docs/hardware/communication_circuit.md)
- [Motor controller circuit](../docs/hardware/motor_controller_circuit.md)

The Phase 3 receiver sketch has configured UART pins. Those are firmware settings, not evidence that the Phase 2 physical wiring was changed. Check them against the Phase 2 pin documentation and the actual working setup before modifying anything.

## 3. What Phase 3 adds

- A 20-feature runtime feature builder for authenticated, parsed sensor packets.
- Five experimental multi-label attack outputs: MITM/forgery, packet flooding, packet drop/jamming, replay and false sensor injection.
- Python feature engineering, Random Forest training and prediction scripts.
- Original sensor/event CSV captures and dataset provenance/audit notes.
- Model inference integrated into the ESP32 #2 receiver firmware.

**Important runtime behaviour:** AI detections are diagnostic only and do not directly trigger HALT. Existing deterministic IDS rules continue to control the Phase 2 alert/HALT behaviour. Packets rejected before authentication/decryption do not reach AI inference. A packet dropped entirely cannot be classified at that exact instant; later sequence gaps or communication timeout may expose loss.

## 4. Repository map

- `edge_ai_ids/data/raw/` — original captures; preserve unchanged.
- `edge_ai_ids/data/processed/` — processed dataset and label/provenance artifacts.
- `edge_ai_ids/docs/DATASET_AND_MODEL_STATUS.md` — overlap, label provenance and validation limitations.
- `edge_ai_ids/training/src/` — feature engineering, training and prediction.
- `edge_ai_ids/training/processed/` — training input copy and generated feature files.
- `edge_ai_ids/training/models/` — trained Python model artifact.
- `edge_ai_ids/firmware/` — receiver sketch and C++ feature/model inference files.

## 5. Clone and prepare

Install Git, Arduino IDE 2.x with ESP32 board support, Python 3.10+ and (recommended) VS Code.

```bash
git clone https://github.com/Yashwanth-RK/WARDEN-An-Edge-AI-Based-Security-Gateway.git
cd WARDEN-An-Edge-AI-Based-Security-Gateway
```

Do not change the Phase 2 wiring to follow a software README. For physical setup, use the Phase 2 hardware documents linked above.

## 6. Python training workflow

Open a terminal in `PHASE 3/edge_ai_ids/training/`:

```bash
python -m venv .venv
```

Activate:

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

The feature-engineering script expects this input inside the training folder:

`processed/sensor_records_event_window_pseudolabels.csv`

The canonical processed dataset is stored in `../data/processed/`. Copy the required CSV into `training/processed/` (or update the script's input path consistently) before running:

```bash
python src/feature_engineering.py
python src/train_model.py
python src/predict.py
```

Run from the training directory because script paths are relative to the current working directory. Outputs include engineered features, metadata and `models/warden_rf_multilabel.joblib`.

## 7. Receiver firmware workflow

1. Open the complete receiver sketch folder in Arduino IDE.
2. Keep the `.ino`, `.cpp` and `.h` files together.
3. Select the ESP32 #2 board and its actual COM port.
4. Preserve the Phase 2 wiring. Check firmware pin definitions against the Phase 2 pin-configuration document before any change.
5. Select a partition scheme large enough for the model. The earlier build required a larger application partition; on a 4 MB module, Huge APP / 3 MB No OTA may be available.
6. Verify/compile first. Do not upload if compilation fails or the application exceeds the selected partition.
7. Keep a backup of the working receiver firmware.

Do not alter flash size beyond the physical module capacity. If the model does not fit, reduce/retrain/export a smaller model rather than changing hardware assumptions.

## 8. Dataset and model guardrails

- Event-window labels derived from IDS event logs are candidate pseudo-labels, not independent ground truth.
- The user-confirmed normal passthrough capture contains 565 records and overlaps the longer flood-total capture. Deduplicate it in processed data.
- Other known overlaps: flood-b1 sensor data is contained in flood-total; nreplay sensor data overlaps forged sensor data.
- Unlabelled records are not automatically normal.
- Python timing is derived from capture epoch timestamps and sorting; ESP32 runtime uses receiver-side `millis()` and packet arrival order. Verify parity.
- The original row-level random split can leak capture-specific patterns. Use independent capture/session-based evaluation.
- A high AI score is not proof of an attack and is not currently an automatic HALT command.

See [Dataset and model status](edge_ai_ids/docs/DATASET_AND_MODEL_STATUS.md) before interpreting metrics.

## 9. Next engineering milestones

1. Add receiver-side CSV logging for receiver `millis()`, packet number, sensor values, authentication result and IDS outcome.
2. Collect multiple independent normal sessions and multiple independent sessions per attack mode.
3. Record a capture manifest for each session (mode, parameters, duration, firmware version, date and notes).
4. Deduplicate records while retaining source provenance.
5. Rebuild features using actual arrival order and receiver-side timing.
6. Add only verified normal examples as all-zero attack targets; keep unknown rows unlabelled.
7. Split train/test by capture session.
8. Report per-attack precision, recall, F1 and false-positive rate on independent normal sessions.
9. Compare Python and ESP32 feature vectors on the same packet sequence.

## 10. Suggested teammate task split

- **Firmware:** receiver-side CSV logger and Python/C++ feature parity test.
- **Data:** capture manifest, integrity checks, deduplication and new independent captures.
- **ML:** session-based evaluation, normal examples, retraining and model-size reduction.
- **Integration:** receiver build size, live inference output and deterministic IDS interaction.

Record firmware/model changes in Git and update the capture manifest. Keep raw captures immutable.
