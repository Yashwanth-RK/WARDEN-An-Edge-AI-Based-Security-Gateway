# WARDEN motor controller — Arduino UNO, A4988 and 12 V supply

The Arduino UNO is USB-powered by Laptop 2. The separate 12 V DC adapter is stated to be rated 2 A and powers the A4988 motor supply (VMOT). The user confirms the system uses an A4988 module, also stated to be rated 2 A, and a common ground.

## UNO-to-A4988 control and logic

| Arduino UNO | A4988 pin | Function |
|---|---|---|
| 5V | VDD | Driver logic supply |
| GND | GND (logic) | Logic reference |
| D3 | STEP | Step pulse |
| D4 | DIR | Direction |
| D5 | ENABLE | Driver enable |

## A4988 motor supply and motor

| A4988 pin | Connect to |
|---|---|
| VMOT | +12 V adapter |
| GND (motor supply) | 12 V adapter negative / common ground |
| 1A, 1B | One motor coil pair |
| 2A, 2B | The other motor coil pair |
| RESET | Tie to SLEEP |
| SLEEP | Tie to RESET |
| MS1, MS2, MS3 | GND for full-step mode |

Identify the motor's two coil pairs using its datasheet or a multimeter continuity/resistance test. Do not infer coil pairs solely from wire colours.

## Diagram

```mermaid
flowchart TB
  L2[Laptop 2 USB] --> UNO[Arduino UNO]
  UNO -->|5V and GND| LOGIC[A4988 VDD and GND]
  UNO -->|D3 STEP, D4 DIR, D5 ENABLE| CTRL[A4988 control pins]
  AD[12 V DC adapter, stated 2 A] -->|+12 V and negative| VM[A4988 VMOT and GND]
  LOGIC --> DRV[A4988 driver]
  CTRL --> DRV
  VM --> DRV
  DRV -->|1A 1B 2A 2B| MOTOR[Stepper motor]
  UNO -. common ground .- AD
```

## Required precautions

- Fit a suitably rated electrolytic bulk capacitor close to A4988 VMOT and GND; follow the carrier-board documentation (commonly 100 µF or greater is used for this supply decoupling).
- Check adapter polarity and voltage with a multimeter before connection.
- Set the A4988 current limit using the actual carrier's sense-resistor value and the motor's rated phase current. Do not guess VREF.
- The stated 2 A adapter and A4988 ratings do not establish a safe continuous motor-current setting. The driver's practical current capability depends on carrier design, cooling and current-limit configuration.
- Never connect or disconnect motor wires while the driver is powered.
- Do not power VMOT from the UNO 5 V pin.
- Verify the A4988 carrier's ENABLE polarity and RESET/SLEEP wiring against its board documentation.
- The firmware's HALT behaviour stops step pulses and changes ENABLE; it does not physically disconnect the 12 V motor supply.

The exact motor model, rated phase current and A4988 carrier revision have not yet been recorded. Verify them before finalising current-limit settings or declaring the circuit fully validated.
