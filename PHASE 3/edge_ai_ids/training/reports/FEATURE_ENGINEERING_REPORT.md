# WARDEN Edge AI — Feature engineering report

## Output
- Rows: 3625
- Candidate model features: 20
- Runs: 2 (flood_total_run, forged_run)
- Streams: RECEIVER_RX, SENDER_TX

## Features created
- `temperature_C`
- `humidity_pct`
- `vibration_adc`
- `interarrival_ms`
- `packet_no_delta`
- `packet_gap_count`
- `packet_number_repeated`
- `packet_number_reversal`
- `temperature_C_past5_mean`
- `temperature_C_past5_std`
- `temperature_C_delta`
- `temperature_C_abs_delta`
- `humidity_pct_past5_mean`
- `humidity_pct_past5_std`
- `humidity_pct_delta`
- `humidity_pct_abs_delta`
- `vibration_adc_past5_mean`
- `vibration_adc_past5_std`
- `vibration_adc_delta`
- `vibration_adc_abs_delta`

## Method
- Records sorted by run, stream, epoch timestamp, and packet number.
- Inter-arrival time and packet-number deltas computed only within each run and stream.
- Packet gaps, repeated packet numbers, and packet-number reversals derived from packet deltas.
- For temperature, humidity, and vibration, calculated current value, change, absolute change, and previous-five-record mean/std.
- Rolling statistics use only earlier records (`shift(1)`), not the current or future record.
- Run, stream, timestamps, source file, and candidate labels are retained in metadata, not in the model feature matrix.

## Important limitations
1. `source` is excluded because values such as `MITM` and `SENT` encode the attack condition and would leak labels.
2. Event-derived labels remain pseudo-labels, not independently verified ground truth.
3. There are only two underlying runs. Random row-level train/test splitting would produce misleading performance. Collect independent repeated runs for credible evaluation.
4. First rows and insufficient rolling-history rows contain NaNs. Imputation must be fitted on training data only after the split.
5. Packet inter-arrival features depend on observing a stream of packets at inference time. If the eventual ESP32 deployment observes only a single sensor sample without packet metadata, those features cannot be used there.
