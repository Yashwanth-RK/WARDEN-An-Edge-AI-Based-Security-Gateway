# WARDEN
### Edge-AI-Based Security Gateway for Industrial Communication

WARDEN is a prototype security gateway intended to monitor and protect communication between embedded/industrial devices and an upstream monitoring system. The repository contains ESP32-based sender, receiver and intermediary/intruder firmware, an Arduino-controlled stepper-motor demonstration, Node.js dashboard implementations, predictive-maintenance model artefacts, and hardware wiring documentation.

> **Current prototype scope:** The checked-in implementation is an ESP32/UART bench prototype. The repository's current hardware documentation does not establish a completed CAN/CANopen or Modbus RTU over RS-485 implementation. Those remain possible future integration targets, not features to assume are already implemented.

## Project objectives

- Demonstrate a protected telemetry path between a sender and receiver.
- Exercise an intermediary node that can forward or manipulate traffic for security testing.
- Verify incoming messages and detect events such as invalid or replayed traffic in the prototype.
- Demonstrate a receiver-triggered HALT/RESUME response that can affect the motor demonstration.
- Provide a dashboard for observing telemetry, events and the prototype's control state.
- Explore predictive-maintenance outputs using the model artefacts included in the repository.

## System overview

The current bench setup is organised around these nodes:

| Node | Role |
|---|---|
| Sender ESP32 | Reads sensor data and transmits telemetry |
| Intruder ESP32 | Sits in the data path and can forward or manipulate packets for testing |
| Receiver ESP32 | Receives and validates packets, reports security events and issues control signals |
| Arduino UNO | Receives the control signal and drives the stepper motor through an A4988 |
| Laptop dashboard | Runs the Node.js dashboard and connects to configured serial ports |

### Communication path

```mermaid
flowchart LR
  S[Sender ESP32] --> I[Intruder ESP32]
  I --> R[Receiver ESP32]
  R -->|HALT / RESUME| U[Arduino UNO]
  U -->|STEP / DIR / ENABLE| D[A4988 driver]
  D --> M[Stepper motor]
  R -->|Serial telemetry / events| H[Dashboard]
```

The current documented data path uses UART serial links. Refer to the [hardware wiring documentation](docs/hardware/README.md) for pin assignments and the bench topology.

## Repository structure

```text
.
├── PHASE 2/
│   ├── README.md
│   ├── DHT_SENDER_PHASE_2_90_PER_WORKDONE/
│   ├── DHT_RECEIVER_PHASE_2_90_PER_WORKDONE/
│   ├── intruder_code_p2.ino
│   └── warden v1/
├── VAJRA_MOTOR_SIMULATION/
│   ├── TEST1/
│   └── warden_v2/
├── firmware/
│   ├── dht_sender/
│   ├── dht_receiver/
│   └── intruder/
└── docs/
    └── hardware/
```

Some firmware and dashboard artefacts are retained in more than one location as earlier iterations or packaged snapshots. Check the phase-specific README files before choosing which copy to run.

## Development phases

### Phase 1 — Initial prototype
The repository's earlier prototype work is retained in the initial simulation and firmware directories. It includes the sender/receiver/intruder and motor-control experiments that underpin the current bench demonstration. The repository currently does not contain a dedicated `PHASE 1/` folder; the earlier work remains under `VAJRA_MOTOR_SIMULATION/`.

### Phase 2 — DHT telemetry and dashboard
See [`PHASE 2/README.md`](PHASE%202/README.md). This phase includes the DHT sender/receiver sketches, intermediary firmware, and the WARDEN v1 dashboard package.

### Hardware documentation update
The current documentation branch adds firmware-derived pin mappings, the two-laptop USB arrangement, the separate motor supply, A4988 wiring, and system-level Mermaid diagrams. See [`docs/hardware/README.md`](docs/hardware/README.md).

## Hardware currently documented

- Three ESP32 boards: sender, intermediary/intruder and receiver.
- DHT11 temperature/humidity sensor.
- SW-420 vibration sensor module, using its analogue output (AO) in the documented sender setup.
- Arduino UNO motor-control board.
- A4988 stepper-motor driver and stepper motor.
- Separate 12 V DC adapter for the motor-driver supply.
- Two-laptop USB arrangement for powering/programming the boards.

The stated adapter rating is 12 V, 2 A; the A4988 module is also stated to be rated 2 A. These stated ratings do **not** determine the safe motor phase-current setting. Confirm the motor's rated phase current, the exact A4988 carrier revision, current-limit procedure and cooling requirements before operation.

## Getting started

### Dashboard demo

The repository contains dashboard versions in:
- [Phase 2 WARDEN v1](PHASE%202/warden%20v1/)
- [VAJRA motor simulation WARDEN v2](VAJRA_MOTOR_SIMULATION/warden_v2/)

Each package has its own README/instructions. In general:

```bash
npm install
node server.js
```

Run these commands from the selected dashboard directory. Use its README for serial-port configuration and hardware-specific setup. The no-hardware demo mode is the safest way to inspect the dashboard before connecting boards.

### Firmware

Open the relevant `.ino` file in Arduino IDE or use the Arduino CLI with the correct board package and required libraries. Select the correct ESP32/UNO board and COM/serial port for each device. Check the phase-specific files and pin map before flashing.

## Documentation

- [Hardware documentation index](docs/hardware/README.md)
- [Pin configuration](docs/hardware/pin_configuration.md)
- [Power distribution](docs/hardware/power_distribution.md)
- [Overall circuit topology](docs/hardware/circuit_diagram.md)
- [Sender circuit](docs/hardware/sender_circuit.md)
- [Communication circuit](docs/hardware/communication_circuit.md)
- [Motor controller circuit](docs/hardware/motor_controller_circuit.md)

## Security and validation notes

This repository is a prototype and demonstration, not a production-ready industrial security product. Before treating it as production-grade, the implementation needs a documented threat model, secure key provisioning and lifecycle, robust nonce/replay persistence, independent security testing, and measured detection/false-positive/latency/resource results. Dashboard indicators and model outputs should be interpreted in the context of the code and data actually connected.

## Project status

The repository captures multiple prototype iterations and supporting documentation. Hardware wiring notes have been added, but native CAD schematics, final component verification, and repeatable quantitative validation remain follow-up work. See the phase README and hardware validation notes for the current state.
