# WARDEN hardware documentation

Use these documents together when wiring or reproducing the current prototype:

1. [Pin configuration](pin_configuration.md) — firmware-derived GPIO/UART pin assignments for all boards.
2. [Sender circuit](sender_circuit.md) — ESP32, DHT11 and SW-420 AO wiring.
3. [Communication circuit](communication_circuit.md) — three-ESP32 inline data path and receiver control wiring.
4. [Motor controller circuit](motor_controller_circuit.md) — Arduino UNO, A4988, stepper motor and 12 V motor supply.
5. [Power distribution](power_distribution.md) — two-laptop USB power arrangement, separate motor supply and grounding.
6. [Overall circuit topology](circuit_diagram.md) — complete system-level view.

## Validation status

These are source-grounded wiring documents based on the TEST1 firmware and hardware details confirmed by the project owner. They are not yet a fully verified CAD/KiCad electrical schematic.

### Confirmed ratings and arrangement

- Separate motor supply: 12 V DC adapter, stated 2 A rating.
- Motor driver: A4988 module, stated 2 A rating.
- Laptop 1 USB powers sender and receiver ESP32 boards.
- Laptop 2 USB powers intruder ESP32 and Arduino UNO.
- The setup uses a common ground reference.

The stated 2 A ratings do not establish a safe continuous motor-current setting. Before operating the motor stage, confirm the exact stepper motor model and rated phase current, A4988 carrier revision and current-limit procedure, and cooling requirements. Also verify sensor-module supply/logic levels and motor coil pairs against the actual hardware.
