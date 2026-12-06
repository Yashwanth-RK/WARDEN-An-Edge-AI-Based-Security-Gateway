# Dataset and model status

## Existing capture inventory

The initial experimental dataset contains five sensor-capture CSVs and five event-log CSVs. The normal event-log file is empty.

Sensor files previously inventoried:
- `n sensor data.csv`: 565 rows.
- `flood b1 sensor.csv`: 1,352 rows.
- `flood total s.csv`: 2,961 rows.
- `forged s.csv`: 664 rows.
- `nreplay s.csv`: 453 rows.

Event-log files:
- `flood b1.csv`: 497 rows.
- `flood total.csv`: 2,182 rows.
- `forged.csv`: 538 rows.
- `nreplay.csv`: 243 rows.
- `normal.csv`: empty.

## Provenance and overlap

The user confirmed that the 565-record `n sensor data.csv` capture was recorded while ESP32 #3 remained in normal passthrough mode. It spans approximately 22:00:44–22:19:32 and is a sender-side `SENDER_TX` capture.

This normal reference is not an independent run: its records are an exact subset of `flood total s.csv`. Deduplicate overlapping records and preserve provenance; do not count the same records twice or treat them as independent validation.

Other observed exact overlaps:
- `flood b1 sensor.csv` is an exact subset of `flood total s.csv`.
- `nreplay s.csv` is an exact subset of `forged s.csv`.

## Label limitations

Attack event windows were derived from IDS event logs. They are candidate pseudo-labels, not independently verified ground truth. Overlapping event windows can produce multi-label records. Records outside known event windows must remain unlabelled unless their normal/attack state is independently established.

The original training script excludes `candidate_label == "unlabelled"`; therefore, verified normal examples must be explicitly added with all five attack targets equal to zero. Do not silently treat every unlabelled row as normal.

## Feature and evaluation limitations

The Python feature pipeline uses `epoch_ms` and sorts by run, stream, epoch and packet number. The ESP32 feature builder uses receiver-side elapsed milliseconds and packet arrival order. Confirm that both pipelines use equivalent timing and ordering before trusting model outputs.

The original training script randomly splits rows from the same run. This can leak capture-specific patterns into both training and test partitions. Evaluation should split by independent capture sessions, and the dataset should contain multiple independent runs per category.

## Immediate next work

1. Add receiver-side CSV logging for receiver `millis()`, packet number, sensor values, authentication result and IDS outcome.
2. Collect multiple independent normal and attack sessions with documented configurations.
3. Deduplicate records while retaining capture provenance.
4. Rebuild features using arrival order and receiver-side time.
5. Add verified normal records as all-zero attack targets.
6. Use capture-grouped evaluation and report per-attack precision, recall, F1 and false-positive rate on independent normal captures.
