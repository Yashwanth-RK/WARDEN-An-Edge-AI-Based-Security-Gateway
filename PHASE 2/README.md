# WARDEN — Phase 2

## Purpose

Phase 2 contains the second-stage prototype work: DHT11-based sender/receiver firmware, the inline intruder firmware, the WARDEN v1 dashboard package, and the associated prototype files.

This folder preserves the Phase 2 implementation and experiments. The hardware wiring documentation added later is maintained centrally under [`docs/hardware/`](../docs/hardware/README.md).

## Work recorded in this phase

### 1. Sender and receiver firmware
- Dedicated ESP32 sender and receiver sketches for the DHT-based data path.
- Sender/receiver implementation is stored in:
  - `DHT_SENDER_PHASE_2_90_PER_WORKDONE/`
  - `DHT_RECEIVER_PHASE_2_90_PER_WORKDONE/`

### 2. Intruder / intermediary firmware
- `intruder_code_p2.ino` contains the Phase 2 intermediary/intruder firmware.
- The repository also keeps a copy under `firmware/intruder/`.

### 3. Dashboard package
- `warden v1/` contains the Node.js dashboard package, including `server.js`, its package manifests, public UI assets, and receiver patch notes.
- The included instructions support a no-hardware demo mode and a serial-port live mode.
- The dashboard README describes attack simulation and the receiver patch needed for hardware cutoff control.

### 4. Related prototype artefacts
- `warden v1.zip` is retained as an archived package snapshot.

## How to run the Phase 2 dashboard

From the `warden v1/` directory:

```bash
npm install
node server.js
```

Open `http://localhost:3000` for the demo mode. For live operation, configure the serial-port environment variables described in [`warden v1/README.txt`](warden%20v1/README.txt). Close any serial monitor that is already using those ports.

## Hardware documentation

The current bench wiring and power distribution references are maintained in the central hardware documentation:

- [Hardware documentation index](../docs/hardware/README.md)
- [Pin configuration](../docs/hardware/pin_configuration.md)
- [Power distribution](../docs/hardware/power_distribution.md)
- [Overall circuit topology](../docs/hardware/circuit_diagram.md)
- [Motor controller wiring](../docs/hardware/motor_controller_circuit.md)

## Current limitations / items still to validate

- The hardware documentation is a Markdown/Mermaid wiring reference, not a native KiCad schematic.
- Confirm the exact stepper motor model and rated phase current before setting the A4988 current limit.
- Confirm the exact A4988 carrier revision and its current-limit procedure.
- The stated 12 V adapter and A4988 ratings are 2 A each; these figures alone do not establish a safe continuous motor-current setting.
- Hardware measurements and repeatable quantitative validation results should be added when available.

## Phase status

Phase 2 implementation files and dashboard artefacts are present in this folder. The documentation work describes the known prototype setup; remaining hardware verification items are explicitly listed above.
