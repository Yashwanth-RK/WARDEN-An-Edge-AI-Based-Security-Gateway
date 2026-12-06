# Raw experimental captures

This directory contains the original WARDEN CSV captures. Preserve these files exactly as collected; do not overwrite them with deduplicated, relabelled or feature-engineered data.

## Source files

### Sensor captures
- `n sensor data.csv`
- `flood b1 sensor.csv`
- `flood total s.csv`
- `forged s.csv`
- `nreplay s.csv`

### IDS/event logs
- `normal.csv`
- `flood b1.csv`
- `flood total.csv`
- `forged.csv`
- `nreplay.csv`

## Provenance and overlap notes

- The 565-row `n sensor data.csv` capture was confirmed to have been recorded with ESP32 #3 in normal passthrough mode.
- That normal capture overlaps records in `flood total s.csv`; preserve both originals but deduplicate during processing.
- `flood b1 sensor.csv` overlaps the longer `flood total s.csv` capture.
- `nreplay s.csv` overlaps `forged s.csv`.
- Event-log-derived labels are candidate pseudo-labels, not independent ground truth.
- `normal.csv` is an empty event log; it is not a normal sensor capture.

## Rules for teammates

1. Never edit or replace a raw capture in place.
2. Record every new capture in `../capture_manifest_template.csv` (make a separate completed manifest entry/file for each session).
3. Keep the original filename and note the capture mode, firmware version, date/time, duration and attack parameters.
4. Put cleaned, deduplicated, labelled and feature-engineered files in processed-data folders, never here.
5. Do not label all records outside an attack window as normal. Unknown rows remain unlabelled unless independently verified.

The processed versions and audit notes are stored separately under `../processed/` and `../../docs/`.
