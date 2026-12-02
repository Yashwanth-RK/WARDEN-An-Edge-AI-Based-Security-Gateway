# WARDEN power distribution and motor-driver wiring

This document records the confirmed bench power arrangement and A4988 wiring for the prototype.

## 1. Confirmed power sources

| Hardware | Power source | Function |
|---|---|---|
| Sender ESP32 #1 | Laptop 1 USB | Board power, programming and serial debug |
| Receiver ESP32 #2 | Laptop 1 USB | Board power, programming and serial debug |
| Intruder ESP32 #3 | Laptop 2 USB | Board power, programming, serial debug and attack-mode input |
| Arduino UNO | Laptop 2 USB | Board power, programming and serial debug |
| A4988 motor supply (VMOT) | Separate 12 V DC adapter, rated 2 A | Motor power |
| A4988 logic supply (VDD) | Arduino UNO 5 V | Driver logic supply |
| Motor | A4988 motor outputs | Driven by the motor driver |

The user confirms that the separate 12 V DC adapter is rated **2 A** and the A4988 driver module is also marked/rated **2 A**. These are recorded as the stated component ratings, not as a verified safe continuous motor-current operating point. The motor's rated phase current and the exact A4988 carrier's current-limit characteristics still need to be checked before setting the current limit.

The 12 V adapter is connected to the motor-driver supply only. It must not be connected directly to an ESP32, ESP32 GPIO, or the UNO 5 V rail. The user confirms that the prototype uses a common ground.

## 2. A4988 terminal mapping

The following mapping is transcribed from the supplied A4988 wiring reference.

### Motor terminals

| Motor wire colour | A4988 terminal |
|---|---|
| Blue | 1A |
| Cream | 1B |
| Red | 2A |
| Yellow | 2B |

These labels define the supplied wire-to-terminal mapping. Confirm the motor's actual lead colours and connector orientation before energising it.

### Power terminals

| A4988 terminal | Connect to |
|---|---|
| VMOT | 12 V adapter positive |
| GND (motor supply) | 12 V adapter negative / common ground |

### Logic and control terminals

| A4988 pin | Connect to |
|---|---|
| VDD | Arduino UNO 5 V |
| GND (logic) | Arduino UNO GND / common ground |
| STEP | Arduino UNO D3 |
| DIR | Arduino UNO D4 |
| ENABLE | Arduino UNO D5 |
| RESET | Tie to SLEEP |
| SLEEP | Tie to RESET |
| MS1 | GND |
| MS2 | GND |
| MS3 | GND |

With MS1, MS2 and MS3 held LOW, the reference configures full-step mode. RESET and SLEEP are tied together so the driver is not held in reset/sleep. Verify the actual module silkscreen and manufacturer documentation because terminal-board revisions can differ.

## 3. Two-laptop USB arrangement

- Laptop 1 USB powers the sender and receiver ESP32 boards.
- Laptop 2 USB powers the intruder ESP32 and Arduino UNO.
- The separate 12 V, 2 A adapter powers the A4988 motor supply.
- Signal grounds and motor-driver ground share a common reference, as confirmed by the user.
- Do not connect the +5 V USB rails of the two laptops together, and do not back-feed 12 V into either laptop or a development-board USB/5 V rail.

## 4. Grounding and safety

- Connect the A4988 logic GND and motor-supply GND to the common ground reference as required by the module.
- Check 12 V adapter polarity and output voltage with a multimeter before connecting it.
- Disconnect the 12 V adapter and USB power before changing motor or driver wiring.
- Never connect or disconnect motor leads while the driver is powered.
- Use appropriately rated wiring and connectors for the motor current.
- The 2 A adapter rating and the A4988's stated 2 A rating do not establish the correct motor current-limit setting. The driver's practical current capability depends on the carrier design, cooling, and current-limit configuration; do not assume 2 A continuous operation.
- Identify the motor's rated phase current and the exact A4988 carrier's sense-resistor/current-limit procedure before adjusting the current limit. Do not set it by guessing.
- If the A4988 board requires a motor-supply bulk capacitor, fit the value and voltage rating specified by its manufacturer close to VMOT/GND. The supplied pinout image does not state a capacitor value.
- The ESP32 GPIOs are 3.3 V logic; do not apply 5 V or 12 V to them.

## 5. Firmware behaviour

The UNO firmware drives STEP on D3, DIR on D4 and ENABLE on D5. It drives ENABLE LOW in setup and when HALT is received. Confirm the A4988 ENABLE polarity from its documentation before relying on this as the intended safe state. The sketch stops generating step pulses when halted; this is not equivalent to disconnecting motor power.

## 6. Remaining hardware details to record

The following are still unverified:
- Exact motor model, rated phase current, or coil resistance.
- Exact A4988 carrier revision and its current-limit adjustment procedure.
- Whether the motor driver includes required thermal protection/cooling provisions.

Record these from the actual component labels or datasheets. Do not set a current limit by guessing.
