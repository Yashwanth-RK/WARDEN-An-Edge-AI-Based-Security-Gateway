# WARDEN — Phase 2 (VAJRA motor simulation and dashboard v2)

## Purpose

This directory contains the later and more developed prototype iteration. It extends the initial DHT sender/receiver/intruder and dashboard work with a motor-control demonstration, a revised dashboard, and predictive-maintenance model integration.

## Main components

### 1. Firmware and bench prototype — `TEST1/`

- `SENDER/SENDER.ino` — sender ESP32 firmware.
- `RECEIVER/RECEIVER.ino` — receiver ESP32 firmware.
- `intruder_updated.ino` — intermediary/intruder ESP32 firmware.
- `arduino_motor.ino` — Arduino UNO stepper-motor controller.

This is the current documented three-ESP32 inline UART test arrangement with a receiver-triggered control path to the Arduino motor demonstration. See the central [hardware documentation](../docs/hardware/README.md) for firmware-derived pin assignments and wiring.

### 2. WARDEN dashboard v2 — `warden_v2/`

The v2 dashboard includes:
- Node.js server and browser dashboard.
- Serial-port integration for sender, receiver, motor controller and intruder.
- Demo mode without connected hardware.
- Sensor-data and IDS-event CSV export.
- Dashboard display of alert/cutoff state and hardware control feedback.
- Predictive-maintenance inference using JSON-exported random-forest models.

The predictive-maintenance models are distinct from the network intrusion-detection logic. The README in `warden_v2/` describes model inputs and dashboard outputs.

### 3. Change notes

[`CHANGES.txt`](CHANGES.txt) records subsequent fixes, including serial-port error/retry handling, dashboard alert-state restoration, HALT/RESUME reporting, RPM fallback adjustment and sender DHT pin-label correction.

## Run dashboard v2

From `warden_v2/`:

```bash
npm install
node server.js
```

Open `http://localhost:3000` for demo mode. For live mode, follow [`warden_v2/README.txt`](warden_v2/README.txt) and configure the serial ports for the connected hardware. Close serial monitors before launching the dashboard.

## Phase 2 progress captured here

- Updated sender, receiver and intruder firmware for the motor/sensor demonstration.
- Arduino UNO stepper-motor control integration.
- Inline intermediary traffic/attack simulation path.
- WARDEN dashboard v2 with live serial integration and CSV export.
- Predictive-maintenance random-forest models exported for Node.js inference.
- Dashboard and firmware fixes documented in `CHANGES.txt`.

## Current limitations and follow-up

- The current prototype's documented data path is UART. CAN/CANopen and Modbus RTU over RS-485 are not established by these files as implemented interfaces.
- The network IDS and predictive-maintenance models are separate capabilities; do not describe the predictive-maintenance models as an Edge-AI network IDS.
- Quantitative validation (detection rate, false-positive rate, latency, resource use and power overhead) should be added when measured.
- Verify motor model/phase-current rating and exact A4988 carrier/current-limit procedure before setting motor current.

## Hardware documentation

- [Hardware documentation index](../docs/hardware/README.md)
- [Pin configuration](../docs/hardware/pin_configuration.md)
- [Power distribution](../docs/hardware/power_distribution.md)
- [Overall circuit topology](../docs/hardware/circuit_diagram.md)
- [Motor controller wiring](../docs/hardware/motor_controller_circuit.md)
