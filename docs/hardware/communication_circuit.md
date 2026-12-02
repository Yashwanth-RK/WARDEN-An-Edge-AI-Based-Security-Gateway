# WARDEN communication circuit — three ESP32 boards and UNO control

Pin assignments below are taken from the TEST1 firmware. All UART links use 9600 baud, 8N1.

## Data path

```mermaid
flowchart LR
  S[Sender ESP32<br/>GPIO17 TX] -->|UART data| I[Intruder ESP32<br/>GPIO16 RX]
  I[Intruder ESP32<br/>GPIO17 TX] -->|Forward / alter / replay / drop| R[Receiver ESP32<br/>GPIO16 RX]
```

## Control path

```mermaid
flowchart LR
  S[Sender ESP32<br/>GPIO27 TX] -->|UART1| R[Receiver ESP32<br/>GPIO27 RX]
  R -->|GPIO18 TX| S2[Sender ESP32<br/>GPIO18 RX]
  R -->|GPIO18 TX| U[Arduino UNO<br/>D10 SoftwareSerial RX]
```

## Point-to-point wiring list

| Signal source | Signal destination |
|---|---|
| Sender GPIO17 TX | Intruder GPIO16 RX |
| Intruder GPIO17 TX | Receiver GPIO16 RX |
| Sender GPIO27 TX | Receiver GPIO27 RX |
| Receiver GPIO18 TX | Sender GPIO18 RX |
| Receiver GPIO18 TX | UNO D10 RX |

Receiver GPIO18 TX fans out to two RX inputs (sender GPIO18 RX and UNO D10 RX). Do not join TX outputs together.

## USB and ground arrangement

- Laptop 1 USB powers sender and receiver ESP32 boards.
- Laptop 2 USB powers intruder ESP32 and Arduino UNO.
- User confirms a common ground reference across the boards.
- Do not join Laptop 1 USB +5 V to Laptop 2 USB +5 V.
- UART signal grounds must share a reference. If unexpected resets, noise, or ground-loop current occur, stop and reassess grounding; use appropriate USB/UART isolation where needed.

## Logic-level caution

ESP32 UART pins are 3.3 V logic. Do not feed a 5 V UART output into an ESP32 RX pin. The UNO D11 TX pin is configured but unused in the current firmware; if it is connected in a future revision, level-shift it before connecting to an ESP32 input.
