# WARDEN Edge-AI Training — Teammate Guide

## Purpose

This folder contains the experimental five-output Random Forest pipeline for:
1. MITM / forged packets
2. Packet flooding
3. Packet drop / jamming
4. Replay
5. False sensor injection

The model uses 20 features. Phase 3 is a software/AI extension on the existing Phase 2 hardware; this Python workflow does not require new boards, sensors or wiring.

## Environment setup

Use Python 3.10 or newer. Open a terminal in this directory:

```bash
python -m venv .venv
```

Activate:

Windows PowerShell:
```powershell
.venv\Scripts\Activate.ps1
```

macOS/Linux:
```bash
source .venv/bin/activate
```

Install dependencies:

```bash
python -m pip install -r requirements.txt
```

## Input data and run order

The feature-engineering script expects:

`processed/sensor_records_event_window_pseudolabels.csv`

The canonical processed dataset is in `../data/processed/`. Copy that file into this folder's `processed/` directory before running the pipeline. Keep the original canonical copy unchanged.

Run all commands from this training directory:

```bash
python src/feature_engineering.py
python src/train_model.py
python src/predict.py
```

Expected outputs:
- `processed/feature_engineered_with_labels.csv`
- `processed/model_features_only.csv`
- `processed/label_and_provenance_metadata.csv`
- `models/warden_rf_multilabel.joblib`

The scripts use paths relative to the current working directory. Do not run them from the repository root unless you first update the paths.

## Current model configuration

- MultiOutputClassifier wrapping RandomForestClassifier
- 400 trees per attack output
- Maximum depth 14
- Minimum samples per leaf 3
- Balanced-subsample class weighting
- Median imputation
- Five binary attack outputs

The saved `.joblib` file is a Python pickle-based artifact. Load it only from a trusted project source and keep it paired with the feature-column order used during training.

## Dataset and evaluation limitations

- Event-window labels are IDS-derived pseudo-labels, not independent ground truth.
- The current training script drops rows labelled `unlabelled`; do not assume those rows are normal.
- Add verified normal captures with all five attack targets set to zero, preserving capture provenance.
- The normal passthrough capture overlaps the longer flood-total capture; deduplicate it in processed data.
- The current row-level random split leaks capture-specific patterns. Replace it with capture/session-grouped evaluation.
- Python timing uses capture epoch differences; ESP32 uses receiver-side `millis()` and packet arrival order. Confirm equivalence before trusting deployed scores.
- A high model score is not a calibrated probability or proof of an attack.

## Before making a performance claim

Use independent capture sessions for evaluation. Report per-attack precision, recall, F1, confusion matrices and false-positive rate on independent normal sessions. Keep unknown records out of the normal class.

## Suggested team responsibilities

- **Data owner:** preserve raw files, maintain capture manifests, deduplicate and audit labels.
- **ML owner:** feature engineering, session-based splits, training, evaluation and model export.
- **Firmware owner:** verify feature parity and model inference on ESP32 #2.
- **Integration owner:** check the receiver build and ensure AI flags remain diagnostic until validated.
