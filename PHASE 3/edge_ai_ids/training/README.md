# WARDEN Edge-AI Training — Teammate Guide

## Purpose

This folder contains the experimental five-output Random Forest pipeline for:
1. MITM / forged packets
2. Packet flooding
3. Packet drop / jamming
4. Replay
5. False sensor injection

The model uses 20 features. See `../docs/DATASET_AND_MODEL_STATUS.md` and the Phase 3 handover guide before interpreting results.

## Environment

Use Python 3.10+.

From this directory:

```bash
python -m venv .venv
```

Activate:

PowerShell:
```powershell
.venv\Scripts\Activate.ps1
```

macOS/Linux:
```bash
source .venv/bin/activate
```

Install:
```bash
python -m pip install -r requirements.txt
```

## Required input and run order

The current script expects:
`processed/sensor_records_event_window_pseudolabels.csv`

This input is part of the processed dataset package. Copy it into this folder's `processed/` directory before running the pipeline. Then run all commands from this training directory:

```bash
python src/feature_engineering.py
python src/train_model.py
python src/predict.py
```

Outputs:
- `processed/feature_engineered_with_labels.csv`
- `processed/model_features_only.csv`
- `processed/label_and_provenance_metadata.csv`
- `models/warden_rf_multilabel.joblib`

The checked-in script's paths are relative to the current working directory. Do not run it from the repository root unless you first update the paths.

## Current model configuration

- MultiOutputClassifier wrapping RandomForestClassifier
- 400 trees per attack output
- Maximum depth 14
- Minimum samples per leaf 3
- Balanced-sub-sample class weighting
- Median imputation
- Five binary attack outputs

The saved `.joblib` file is a Python pickle-based artifact. Only load it from a trusted project source and keep it paired with the feature-column order used during training.

## Important limitations before retraining

- Event-window labels are IDS-derived pseudo-labels, not independent ground truth.
- The existing training script drops rows labelled `unlabelled`; do not assume those rows are normal.
- Add verified normal captures with all five attack targets set to zero, preserving capture provenance.
- The normal passthrough capture overlaps the longer flood-total capture; deduplicate it in processed data.
- The current row-level random split leaks capture-specific patterns. Replace it with capture/session-grouped evaluation.
- The Python timing feature is derived from the capture epoch field; ESP32 uses receiver-side `millis()`. Confirm equivalence before trusting the deployed model.
- A high model score is not a calibrated probability or proof of an attack.

## Before making a performance claim

Use independent capture sessions for evaluation. Report per-attack precision, recall, F1, confusion matrices and false-positive rate on independent normal sessions. Keep unknown records out of the normal class.
