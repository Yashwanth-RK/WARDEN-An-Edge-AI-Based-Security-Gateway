# WARDEN sender circuit — ESP32, DHT11 and SW-420

This is a pin-level wiring reference based on the current sender firmware and the user's confirmation that the SW-420 module's AO output is used.

## Wiring table

| Module | Pin | Connect to |
|---|---|---|
| DHT11 | DATA | Sender ESP32 GPIO26 |
| DHT11 | VCC | Compatible module supply; verify module rating |
| DHT11 | GND | Common GND |
| SW-420 | AO | Sender ESP32 GPIO32 |
| SW-420 | DO | Not connected / unused |
| SW-420 | VCC | Supply required by the exact module |
| SW-420 | GND | Common GND |

The sender board is USB-powered by Laptop 1. Its UART2 data output is GPIO17 TX to the intruder ESP32 GPIO16 RX. Its control UART uses GPIO18 RX and GPIO27 TX.

## Signal overview

```mermaid
flowchart TB
  subgraph S[Sender ESP32 — USB from Laptop 1]
    G26[GPIO26 — DHT DATA]
    G32[GPIO32 — ADC input]
    TX17[GPIO17 — UART2 TX]
    RX18[GPIO18 — UART1 RX]
    TX27[GPIO27 — UART1 TX]
  end
  DHT[DHT11] -->|DATA| G26
  SW[SW-420 module] -->|AO only| G32
  TX17 -->|Encrypted UART packets| INTR[Intruder ESP32 GPIO16 RX]
  RX18 <-->|HALT / RESUME control| RCV[Receiver ESP32 GPIO18 TX]
  TX27 -->|Control UART| RCV2[Receiver ESP32 GPIO27 RX]
```

## Electrical checks

- The signal at GPIO32 must remain within the ESP32 ADC input range and never exceed 3.3 V.
- Do not assume the sensor module's VCC voltage from its appearance; check its board markings/datasheet.
- If the DHT11 is a bare sensor rather than a breakout module, it may require an external data pull-up. Confirm the exact part.
- Keep sensor grounds connected to sender ESP32 GND.
- Firmware reads GPIO32 using `analogRead()`; SW-420 DO is not used.

This is a wiring diagram, not a substitute for checking the actual module pin labels and supply requirements.
