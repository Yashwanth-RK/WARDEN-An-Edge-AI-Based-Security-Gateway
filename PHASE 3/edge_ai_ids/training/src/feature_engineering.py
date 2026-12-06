import pandas as pd
import numpy as np
from pathlib import Path

INPUT = Path("processed/sensor_records_event_window_pseudolabels.csv")
OUT = Path("processed")
df = pd.read_csv(INPUT)
df["epoch_ms"] = pd.to_numeric(df["epoch_ms"], errors="coerce")
df["packet_no"] = pd.to_numeric(df["packet_no"], errors="coerce")
sensor_cols = ["temperature_C", "humidity_pct", "vibration_adc"]
for col in sensor_cols:
    df[col] = pd.to_numeric(df[col], errors="coerce")

df = df.sort_values(["run_id", "stream", "epoch_ms", "packet_no"]).reset_index(drop=True)
group = df.groupby(["run_id", "stream"], sort=False)
X = pd.DataFrame(index=df.index)
for col in sensor_cols:
    X[col] = df[col]
X["interarrival_ms"] = group["epoch_ms"].diff()
X["packet_no_delta"] = group["packet_no"].diff()
X["packet_gap_count"] = (X["packet_no_delta"] - 1).clip(lower=0)
X["packet_number_repeated"] = (X["packet_no_delta"] == 0).astype(int)
X["packet_number_reversal"] = (X["packet_no_delta"] < 0).astype(int)

for col in sensor_cols:
    past = group[col].shift(1)
    past_group = past.groupby([df["run_id"], df["stream"]], sort=False)
    X[f"{col}_past5_mean"] = past_group.transform(
        lambda s: s.rolling(5, min_periods=2).mean()
    )
    X[f"{col}_past5_std"] = past_group.transform(
        lambda s: s.rolling(5, min_periods=2).std()
    )
    X[f"{col}_delta"] = group[col].diff()
    X[f"{col}_abs_delta"] = X[f"{col}_delta"].abs()

metadata_cols = [
    "time_local", "epoch_ms", "run_id", "stream", "packet_no",
    "source_file", "event_attack_types", "candidate_label", "label_status"
]
metadata = df[metadata_cols].copy()
OUT.mkdir(parents=True, exist_ok=True)
pd.concat([metadata, X], axis=1).to_csv(OUT / "feature_engineered_with_labels.csv", index=False)
X.to_csv(OUT / "model_features_only.csv", index=False)
metadata.to_csv(OUT / "label_and_provenance_metadata.csv", index=False)
print(f"Created {len(X)} rows and {len(X.columns)} features.")
