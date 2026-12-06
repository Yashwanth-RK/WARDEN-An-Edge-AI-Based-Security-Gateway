# Raw experimental captures

This directory is reserved for original WARDEN CSV captures. Preserve these files exactly as collected; do not overwrite them with deduplicated or relabelled data.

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

## Data handling notes

- The 565-row `n sensor data.csv` capture was confirmed by the user to have been recorded with ESP32 #3 in normal passthrough mode.
- That normal capture overlaps records in `flood total s.csv`; keep both original files for provenance, but deduplicate during processing.
- `flood b1 sensor.csv` overlaps the longer `flood total s.csv` capture.
- `nreplay s.csv` overlaps `forged s.csv`.
- Event-log-derived labels are candidate pseudo-labels, not independent ground truth.
- `normal.csv` is an empty event log; it is not a normal sensor capture.

The raw CSV files are being staged for repository upload. Do not treat this README alone as evidence that the CSV contents are present in GitHub.
