# WARDEN — Phase 1 (initial DHT prototype)

> **Folder note:** This material currently lives in the repository directory named `PHASE 2`. That directory name is historical/misleading: the work in it is **Phase 1**. The later `VAJRA_MOTOR_SIMULATION/` work is **Phase 2**.

## Scope and implementation

Phase 1 is the initial DHT-based WARDEN prototype. The directory contains:

- `DHT_SENDER_PHASE_2_90_PER_WORKDONE/` — ESP32 DHT sender sketch.
- `DHT_RECEIVER_PHASE_2_90_PER_WORKDONE/` — ESP32 receiver sketch.
- `intruder_code_p2.ino` — intermediary/intruder ESP32 sketch.
- `warden v1/` — Node.js dashboard package, browser UI, receiver patch and setup instructions.
- `warden v1.zip` — archived dashboard package snapshot.

The filenames retain their original names from development; the phase classification here follows the project's actual chronology, not those legacy filenames.

## Dashboard

From `warden v1/`:

```bash
npm install
node server.js
```

Open `http://localhost:3000` for demo mode. The included `README.txt` documents serial-port configuration for live operation. Close any serial monitor holding the required COM/USB port before starting the dashboard.

The v1 dashboard instructions describe attack simulation and the receiver patch required for the hardware cutoff switch.

## Phase 1 progress captured here

- DHT sender and receiver firmware.
- Intermediary/intruder firmware for the communication-path experiment.
- WARDEN v1 Node.js dashboard and web interface.
- Demo and live serial-port operating instructions.
- Receiver patch notes for hardware cutoff control.

## Later development

Phase 2 builds on this foundation in [`VAJRA_MOTOR_SIMULATION/`](../VAJRA_MOTOR_SIMULATION/README.md), adding the motor/sensor demonstration, updated dashboard, predictive-maintenance model artefacts and related firmware changes.

The hardware wiring documentation for the current bench setup is maintained in [`docs/hardware/`](../docs/hardware/README.md).
