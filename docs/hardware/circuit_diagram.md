# WARDEN bench circuit and wiring topology

This document combines the firmware-derived UART/control connections with the confirmed two-laptop power arrangement and the A4988 terminal map supplied for the motor stage.

## 1. System-level communication and control

```mermaid
flowchart LR
  subgraph L1[Laptop 1 — USB]
    S[Sender ESP32 #1]
    R[Receiver ESP32 #2]
  end
  subgraph L2[Laptop 2 — USB]
    I[Intruder ESP32 #3]
    U[Arduino UNO]
  end
  S -->|GPIO17 TX to GPIO16 RX| I
  I -->|GPIO17 TX to GPIO16 RX| R
  S -->|GPIO27 TX to GPIO27 RX| R
  R -->|GPIO18 TX to GPIO18 RX| S
  R -->|GPIO18 TX to UNO D10 RX| U
  U -->|D3 STEP, D4 DIR, D5 ENABLE| H[A4988 driver]
  H --> M[Stepper motor]
  A[12 V DC adapter, stated 2 A] -->|VMOT and motor GND| H
```

## 2. ESP32 sensor and UART connections

| From | To | Purpose |
|---|---|---|
| Sender GPIO17 TX | Intruder GPIO16 RX | Encrypted packet stream |
| Intruder GPIO17 TX | Receiver GPIO16 RX | Forwarded / manipulated packet stream |
| Sender GPIO27 TX | Receiver GPIO27 RX | Sender control UART |
| Receiver GPIO18 TX | Sender GPIO18 RX | HALT / RESUME |
| Receiver GPIO18 TX | UNO D10 RX | HALT / RESUME |

UART links use 9600 baud, 8N1. Connect signal grounds to the common reference. Do not tie TX outputs together.

Sender sensors:
- DHT11 DATA → sender GPIO26.
- SW-420 AO (analogue output) → sender GPIO32. The user confirms the module has AO and DO and that AO is used. DO is not used by the current firmware. Ensure the AO voltage at GPIO32 never exceeds 3.3 V.

## 3. Arduino UNO to A4988

| Arduino UNO | A4988 |
|---|---|
| 5 V | VDD |
| GND | GND (logic) |
| D3 | STEP |
| D4 | DIR |
| D5 | ENABLE |

Driver configuration according to the supplied A4988 pinout reference:
- RESET tied to SLEEP.
- SLEEP tied to RESET.
- MS1, MS2 and MS3 connected to GND (full-step configuration).

## 4. A4988 motor and supply terminals

| A4988 | Connection |
|---|---|
| VMOT | 12 V adapter positive |
| GND (motor supply) | 12 V adapter negative / common ground |
| 1A | Blue motor wire |
| 1B | Cream motor wire |
| 2A | Red motor wire |
| 2B | Yellow motor wire |

Verify motor wire colours and terminal labels against the actual hardware before powering it.

## 5. Power domains

- Laptop 1 USB → sender ESP32 and receiver ESP32.
- Laptop 2 USB → intruder ESP32 and Arduino UNO.
- Separate 12 V DC adapter (stated 2 A) → A4988 VMOT motor supply.
- The A4988 module is also stated to be rated 2 A; this does not establish a safe continuous operating current.
- Common ground reference is shared, as confirmed by the user.
- Do not connect the laptops' USB +5 V rails together and do not back-feed the 12 V rail into any USB-powered board.

## 6. Safety and verification

1. Confirm the adapter polarity and voltage with a multimeter.
2. Confirm the motor's rated phase current and the A4988 current-limit procedure from the actual board documentation before setting/operating it.
3. Do not plug or unplug motor leads while the driver is powered.
4. Verify ENABLE polarity and RESET/SLEEP behaviour for the exact A4988 revision.
5. The firmware HALT stops step pulses and changes ENABLE; it does not remove 12 V from the motor driver.
6. The exact motor model, rated phase current and A4988 carrier revision remain to be recorded. The 2 A adapter rating should also be checked against its physical label before final hardware sign-off.

This is a prototype wiring reference, not a PCB/fabrication schematic. Component-specific electrical ratings must be checked against the actual datasheets.
