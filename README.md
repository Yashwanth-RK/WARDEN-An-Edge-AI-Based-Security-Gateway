# WARDEN
### Edge-AI-Based Security Gateway for Industrial Communication

WARDEN is an evolving embedded-systems security prototype for protected sensor telemetry, intermediary-node attack simulation, receiver-side validation, alert/control responses, dashboard monitoring and experimental Edge-AI intrusion detection.

The repository is organised into three development phases:
- **Phase 1:** initial DHT sender/receiver/intruder prototype and WARDEN v1 dashboard.
- **Phase 2:** three-ESP32 inline UART setup, Arduino UNO/A4988 motor demonstration, WARDEN dashboard v2 and predictive-maintenance model.
- **Phase 3:** software and ML development on the existing Phase 2 hardware platform.

> **Hardware continuity:** Phase 3 does not introduce a new board, sensor, communication interface, motor driver or wiring redesign. It reuses the Phase 2 bench hardware and three-ESP32 UART topology. Phase 3's changes are in receiver firmware/software, Edge-AI feature extraction and inference, dataset preparation, training and documentation. If a future hardware change is made, it must be recorded separately before being described as implemented.

> **Protocol scope:** The demonstrated communication path remains UART. CAN/CANopen and Modbus RTU over RS-485 are possible future integrations, not implemented Phase 3 hardware.

## Development phases

### Phase 1 — Initial prototype
DHT sender/receiver, intermediary/intruder firmware and WARDEN v1 dashboard.
See [Phase 1 README](PHASE%201/README.md).

### Phase 2 — VAJRA motor simulation and dashboard v2
Three ESP32 boards communicate over UART; the receiver can control an Arduino UNO/A4988 stepper-motor demonstration. The v2 dashboard supports serial integration and predictive-maintenance model inference.
See [Phase 2 README](PHASE%202/README.md) and [hardware documentation](docs/hardware/README.md).

### Phase 3 — Edge-AI intrusion detection
Phase 3 retains the Phase 2 hardware arrangement and adds an experimental network IDS layer:
- 20 runtime features extracted from authenticated sensor packets.
- Five experimental attack outputs: MITM/forgery, packet flooding, packet drop/jamming, replay and false sensor injection.
- Python feature engineering, Random Forest training and prediction workflow.
- Dataset provenance, overlap and label-quality audit.
- Teammate handover instructions and validation milestones.

See the [Phase 3 handover guide](PHASE%203/README.md).

## Phase 2 hardware reused in Phase 3

| Existing hardware | Role |
|---|---|
| ESP32 #1 | Legitimate sensor-data sender |
| ESP32 #3 | Inline intermediary / attacker simulator |
| ESP32 #2 | Receiver, AES-GCM validation, deterministic IDS and Edge-AI inference |
| Arduino UNO | Existing motor-control demonstration |
| A4988 + stepper motor | Existing actuator demonstration |
| Existing sensors and power arrangement | Retained from Phase 2 |

No new hardware is required for the current Phase 3 Edge-AI software work. Follow the existing [pin configuration](docs/hardware/pin_configuration.md), [power distribution](docs/hardware/power_distribution.md) and [circuit documentation](docs/hardware/circuit_diagram.md). Do not assume a pin or wiring change unless it is explicitly recorded in the Phase 2 hardware documentation and the relevant firmware.

## Current Phase 3 behaviour and limitations

- The receiver performs the existing AES-GCM authentication/decryption and deterministic IDS checks.
- Edge-AI inference is currently diagnostic; AI flags do not independently trigger motor HALT.
- Packets rejected before authentication/parsing do not reach the AI feature builder.
- Event-log-derived attack labels are pseudo-labels, not independent ground truth.
- Unlabelled rows are not automatically normal.
- The known normal passthrough capture overlaps another capture and must be deduplicated.
- Receiver-side timing/arrival-order parity and independent-session evaluation remain open validation tasks.

## Repository starting points

1. [Phase 3 handover guide](PHASE%203/README.md)
2. [Dataset/model status](PHASE%203/edge_ai_ids/docs/DATASET_AND_MODEL_STATUS.md)
3. [Raw capture README](PHASE%203/edge_ai_ids/data/raw/README.md)
4. [Training README](PHASE%203/edge_ai_ids/training/README.md)
5. [Firmware README](PHASE%203/edge_ai_ids/firmware/README.md)
6. [Hardware documentation](docs/hardware/README.md)

## Run the dashboard

For Phase 2 dashboard v2, open a terminal in `PHASE 2/warden_v2/` and run:

```bash
npm install
node server.js
```

Open `http://localhost:3000`. Follow that folder's README for live serial-port configuration. Close serial monitors using the same COM ports before starting the dashboard.

## Safety and validation

WARDEN is a prototype, not a production-ready industrial security gateway. Do not use experimental AI scores as a safety interlock. Verify motor current limits, wiring, power distribution and emergency-stop behaviour before bench operation. The Phase 2 predictive-maintenance model is distinct from the Phase 3 network intrusion-detection model.
