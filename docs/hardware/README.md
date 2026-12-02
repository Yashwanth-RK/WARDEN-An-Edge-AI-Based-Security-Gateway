# WARDEN hardware documentation

Use these documents together when wiring or reproducing the current prototype:

1. [Pin configuration](pin_configuration.md) — firmware-derived GPIO/UART pin assignments for all boards.
2. [Sender circuit](sender_circuit.md) — ESP32, DHT11 and SW-420 AO wiring.
3. [Communication circuit](communication_circuit.md) — three-ESP32 inline data path and receiver control wiring.
4. [Motor controller circuit](motor_controller_circuit.md) — Arduino UNO, A4988, stepper motor and 12 V motor supply.
5. [Power distribution](power_distribution.md) — two-laptop USB power arrangement, separate motor supply and grounding.
6. [Overall circuit topology](circuit_diagram.md) — complete system-level view.

## Validation status

These are source-grounded wiring documents based on the TEST1 firmware and hardware details confirmed by the project owner. They are not yet a fully verified CAD/KiCad electrical schematic. Before treating the design as build-ready, confirm the exact sensor module supply requirements, stepper motor coil pairs and rated phase current, 12 V adapter current rating, and A4988 carrier revision/current-limit procedure.
