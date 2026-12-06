# WARDEN
### Edge-AI-Based Security Gateway for Industrial Communication

WARDEN is an evolving embedded-systems security prototype. It explores protected telemetry, intermediary-node attack simulation, receiver-side message validation, alert/cutoff responses, dashboard monitoring and predictive maintenance.

The repository is organised chronologically into two development phases. **Phase 1 is the initial DHT-based prototype; Phase 2 is the later VAJRA motor-simulation and dashboard-v2 iteration.**

> **Scope clarification:** The checked-in prototype uses ESP32 UART links. CAN/CANopen and Modbus RTU over RS-485 are potential future industrial-protocol integrations, not interfaces demonstrated by the current code documented here.

## Development phases

### Phase 1 — Initial DHT prototype

The initial implementation contains the DHT sender and receiver sketches, intermediary/intruder firmware and WARDEN v1 Node.js dashboard.

- [Phase 1 README](PHASE%201/README.md).
- Main components: DHT sender/receiver, intruder sketch, v1 dashboard and receiver patch notes.

### Phase 2 — VAJRA motor simulation and WARDEN dashboard v2

The later implementation extends the prototype with the three-ESP32 inline communication test, Arduino UNO motor control, A4988 stepper-driver demonstration, revised dashboard and predictive-maintenance model artefacts.

- [Phase 2 README](PHASE%202/README.md).
- Main components: `TEST1/` firmware, `warden_v2/` dashboard, model files and `CHANGES.txt`.

## Current Phase 2 system overview

| Node | Role |
|---|---|
| Sender ESP32 | Reads sensor data and sends telemetry |
| Intruder ESP32 | Intermediary node used to forward/manipulate traffic for testing |
| Receiver ESP32 | Receives and validates packets, reports events and issues control signals |
| Arduino UNO | Receives control signals and drives the stepper motor |
| A4988 | Stepper motor driver |
| Laptop dashboard | Runs the Node.js dashboard and connects to configured serial ports |

```mermaid
flowchart LR
  S[Sender ESP32] --> I[Intruder ESP32]
  I --> R[Receiver ESP32]
  R -->|HALT / RESUME| U[Arduino UNO]
  U -->|STEP / DIR / ENABLE| A[A4988]
  A --> M[Stepper motor]
  R -->|Serial telemetry and events| D[WARDEN dashboard]
```

## Repository structure

```text
.
├── PHASE 1/                         # Historical folder name; actually Phase 1
│   ├── README.md
│   ├── DHT_SENDER_PHASE_2_90_PER_WORKDONE/
│   ├── DHT_RECEIVER_PHASE_2_90_PER_WORKDONE/
│   ├── intruder_code_p2.ino
│   └── warden v1/
├── PHASE 2/          # Phase 2
│   ├── README.md
│   ├── TEST1/
│   ├── CHANGES.txt
│   └── warden_v2/
├── firmware/                        # Additional copies of Phase 1 firmware
├── docs/
│   └── hardware/
└── README.md
```

## Hardware documented for the current bench setup

- Three ESP32 boards: sender, intermediary/intruder and receiver.
- DHT11 temperature/humidity sensor.
- SW-420 vibration module using analogue output (AO) in the documented sender setup.
- Arduino UNO, A4988 driver and stepper motor.
- Separate 12 V DC adapter for the motor-driver supply.
- Two-laptop USB power arrangement for the development boards.

The adapter and A4988 module are stated to be rated 2 A each. Those ratings do not determine a safe continuous motor-current setting. Confirm the stepper motor's rated phase current, the exact A4988 carrier revision and its current-limit/cooling requirements before operation.

See [hardware documentation](docs/hardware/README.md) for pin assignments, power distribution and wiring diagrams.

## Run the dashboard

There are two dashboard versions:

- **Phase 1 / WARDEN v1:** [`PHASE 1/warden v1/`](PHASE%201/warden%20v1/)
- **Phase 2 / WARDEN v2:** [`PHASE 2/warden_v2/`](PHASE 2/warden_v2/)

From the selected dashboard directory:

```bash
npm install
node server.js
```

Open `http://localhost:3000` for demo mode. For live operation, follow that dashboard folder's README and set the serial-port environment variables for the connected boards. Close serial monitors that are using those ports.

## Security and validation status

This is a prototype, not a production-ready industrial security gateway. Further work should include secure key provisioning and lifecycle, robust nonce/replay state handling, a clearly documented threat model, independent security testing, and measured detection/false-positive/latency/resource/power results.

The predictive-maintenance random-forest models in Phase 2 are separate from the network intrusion-detection logic. Their presence should not be presented as proof of an Edge-AI network IDS.

## Start here — onboarding a new teammate

If you are joining the project, read these in order:

1. [Phase 3 handover guide](PHASE%203/README.md) — current architecture, what works, what is experimental and the next tasks.
2. [Dataset/model status](PHASE%203/edge_ai_ids/docs/DATASET_AND_MODEL_STATUS.md) — capture inventory, overlaps, weak labels and validation gaps.
3. [Raw capture folder](PHASE%203/edge_ai_ids/data/raw/) — original CSV files; never edit these in place.
4. [Training instructions](PHASE%203/edge_ai_ids/training/README.md) — Python environment and training workflow.
5. [Firmware instructions](PHASE%203/edge_ai_ids/firmware/README.md) — receiver sketch setup and safety notes.

**Current handover state:** the raw CSV captures, training scripts, feature-builder source and project notes are in GitHub. The complete receiver sketch, generated WardenModel.cpp, and trained .joblib bundle are part of the local WARDEN_organized_project_v2.zip package but still need to be added to their GitHub folders. Until those large artifacts are committed, clone the repo for documentation/data/scripts and obtain the complete firmware/model package from the project owner.
## Phase 3 — Edge-AI intrusion detection

The current Phase 3 work records the three-ESP32 UART security-gateway experiment, receiver-side feature extraction, Python multi-label training pipeline, dataset provenance audit and validation limitations.

- [Phase 3 README](PHASE%203/README.md)
- [Dataset and model status](PHASE%203/edge_ai_ids/docs/DATASET_AND_MODEL_STATUS.md)
- [Training scripts](PHASE%203/edge_ai_ids/training/src/)
- [ESP32 feature builder](PHASE%203/edge_ai_ids/firmware/)

The Edge-AI IDS remains experimental. Existing event-derived labels are pseudo-labels, the normal reference capture overlaps another capture, and receiver-side timing/session-independent evaluation still need to be established. The current network path demonstrated in this phase is UART; CAN/CANopen and Modbus RTU remain future integrations.

## Hardware and project documentation

- [Phase 1 README](PHASE%201/README.md)
- [Phase 2 README](PHASE%202/README.md)
- [Hardware documentation index](docs/hardware/README.md)
- [Pin configuration](docs/hardware/pin_configuration.md)
- [Power distribution](docs/hardware/power_distribution.md)
- [Overall circuit topology](docs/hardware/circuit_diagram.md)
- [Sender circuit](docs/hardware/sender_circuit.md)
- [Communication circuit](docs/hardware/communication_circuit.md)
- [Motor controller circuit](docs/hardware/motor_controller_circuit.md)
