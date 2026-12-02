# WARDEN hardware pin configuration

This document records the pin assignments in the current TEST1 firmware. It describes the present prototype, not a redesigned PCB.

## 1. ESP32 #1 — Sender

Firmware: `VAJRA_MOTOR_SIMULATION/TEST1/SENDER/SENDER.ino`

| Function | ESP32 pin | Connection / notes |
|---|---:|---|
| DHT11 data | GPIO26 | DHT11 DATA |
| Vibration input | GPIO32 | Firmware uses `analogRead()` and labels this input "Vibration AO" |
| Data UART2 RX | GPIO16 | Configured, not used for the sender-to-intruder transmit path |
| Data UART2 TX | GPIO17 | To intruder ESP32 GPIO16 RX |
| Control UART1 RX | GPIO18 | Receives HALT/RESUME from receiver GPIO18 TX |
| Control UART1 TX | GPIO27 | To receiver ESP32 GPIO27 RX |
| USB serial | USB | Laptop 1; programming and debug |

UART settings: 9600 baud, 8 data bits, no parity, 1 stop bit (9600 8N1).

## 2. ESP32 #2 — Receiver / IDS

Firmware: `VAJRA_MOTOR_SIMULATION/TEST1/RECEIVER/RECEIVER.ino`

| Function | ESP32 pin | Connection / notes |
|---|---:|---|
| Data UART2 RX | GPIO16 | From intruder ESP32 GPIO17 TX |
| Data UART2 TX | GPIO17 | Configured; not used in the current one-way data chain |
| Control UART1 RX | GPIO27 | From sender ESP32 GPIO27 TX |
| Control UART1 TX | GPIO18 | To sender GPIO18 RX and Arduino UNO D10 RX |
| Alert LED | GPIO22 | External LED only with suitable series resistor, if not onboard |
| Resume button | GPIO19 | Button between GPIO19 and GND; configured as INPUT_PULLUP |
| USB serial | USB | Laptop 1; programming and debug |

UART settings: 9600 baud, 8N1. The receiver's GPIO18 control output is connected to two receive inputs (sender GPIO18 and UNO D10); do not connect those receive pins to each other as outputs.

## 3. ESP32 #3 — Intruder / inline relay

Firmware: `VAJRA_MOTOR_SIMULATION/TEST1/intruder_updated.ino`

| Function | ESP32 pin | Connection / notes |
|---|---:|---|
| Data UART2 RX | GPIO16 | From sender ESP32 GPIO17 TX |
| Data UART2 TX | GPIO17 | To receiver ESP32 GPIO16 RX |
| Status LED | GPIO2 | Firmware toggles this pin during forwarding/transmission |
| USB serial | USB | Laptop 2; programming, debug and attack-mode input |

UART settings: 9600 baud, 8N1. Attack modes are entered through the USB serial monitor: `n`, `f`, `b`, `d`, `r`.

## 4. Arduino UNO — Motor controller

Firmware: `VAJRA_MOTOR_SIMULATION/TEST1/arduino_motor.ino`

| Function | UNO pin | Connection / notes |
|---|---:|---|
| Receiver command RX | D10 | SoftwareSerial RX; from receiver ESP32 GPIO18 TX |
| SoftwareSerial TX | D11 | Configured but not used by the current firmware |
| Step | D3 | To HW-134A STEP |
| Direction | D4 | To HW-134A DIR |
| Enable | D5 | To HW-134A ENABLE |
| USB | USB | Laptop 2; board power, programming and debug |

The current sketch assumes an external stepper driver. The supplied hardware reference identifies the driver terminal board as HW-134A. Its motor terminal mapping and control connections are documented in [power_distribution.md](power_distribution.md). The exact motor model/rating should be recorded from its label or datasheet; do not assume a NEMA17 rating from the firmware.

## 5. UART signal wiring summary

The current data path is a one-direction inline chain:

1. Sender GPIO17 TX → Intruder GPIO16 RX.
2. Intruder GPIO17 TX → Receiver GPIO16 RX.

The control path is:

1. Sender GPIO27 TX → Receiver GPIO27 RX.
2. Receiver GPIO18 TX → Sender GPIO18 RX.
3. Receiver GPIO18 TX → Arduino UNO D10 RX.

All UART links use 9600 8N1. Connect signal grounds to the common ground reference. Do not tie two TX outputs together.

## 6. Sensor compatibility note — SW-420

The sender firmware currently calls `analogRead(GPIO32)` and prints "Vibration AO". Many common SW-420 comparator modules expose a digital output (DO), rather than a true analogue output (AO). Check the exact module's pin labels before wiring:

- If the module genuinely provides AO, connect AO to GPIO32 and verify its output voltage never exceeds the ESP32's permitted input voltage.
- If it provides DO only, do not connect DO and assume it is an analogue vibration level. Change the firmware to use `digitalRead()` and document the threshold/pulse interpretation, or use a sensor module with an analogue output.

Do not apply 5 V to an ESP32 GPIO. Confirm the module's supply and output-level requirements from its board documentation.

## 7. Electrical safety

- ESP32 GPIO is 3.3 V logic. Never feed 5 V or 12 V into an ESP32 GPIO.
- Do not connect the two laptops' USB 5 V rails together.
- Keep TX-to-RX direction as shown; never connect TX directly to TX.
- The prototype uses a common ground reference for the UART/control signals and the 12 V motor supply.
- Disconnect power before changing motor-driver or motor wiring.
