import pandas as pd
import numpy as np
import joblib
from sklearn.model_selection import train_test_split
from sklearn.impute import SimpleImputer
from sklearn.ensemble import RandomForestClassifier
from sklearn.multioutput import MultiOutputClassifier
from sklearn.pipeline import Pipeline
from pathlib import Path

DATA = Path("processed/feature_engineered_with_labels.csv")
OUT = Path("models")
OUT.mkdir(exist_ok=True)
attacks = ["mitm_forged", "packet_flooding", "packet_drop_jamming", "replay", "false_sensor_injection"]
features = [
    "temperature_C","humidity_pct","vibration_adc","interarrival_ms","packet_no_delta",
    "packet_gap_count","packet_number_repeated","packet_number_reversal",
    "temperature_C_past5_mean","temperature_C_past5_std","temperature_C_delta","temperature_C_abs_delta",
    "humidity_pct_past5_mean","humidity_pct_past5_std","humidity_pct_delta","humidity_pct_abs_delta",
    "vibration_adc_past5_mean","vibration_adc_past5_std","vibration_adc_delta","vibration_adc_abs_delta"
]
df = pd.read_csv(DATA)
df = df[df.candidate_label.ne("unlabelled")].copy()
for attack in attacks:
    df["target_"+attack] = df.candidate_label.fillna("").apply(lambda s: int(attack in s.split("|")))
X = df[features].replace([np.inf,-np.inf],np.nan)
Y = df[["target_"+a for a in attacks]]
Xtr, Xte, Ytr, Yte = train_test_split(
    X, Y, test_size=0.20, random_state=42, stratify=df.run_id
)
pipeline = Pipeline([
    ("imputer", SimpleImputer(strategy="median")),
    ("classifier", MultiOutputClassifier(RandomForestClassifier(
        n_estimators=400, max_depth=14, min_samples_leaf=3,
        class_weight="balanced_subsample", random_state=42, n_jobs=-1
    )))
])
pipeline.fit(Xtr,Ytr)
joblib.dump({"pipeline":pipeline,"feature_columns":features,"attack_names":attacks},
            OUT/"warden_rf_multilabel.joblib")
print("Model saved. Supply rows with the 20 feature columns in the same order.")
