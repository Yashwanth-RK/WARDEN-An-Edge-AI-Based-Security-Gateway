import joblib
import pandas as pd
from pathlib import Path

bundle = joblib.load(Path("models/warden_rf_multilabel.joblib"))
model = bundle["pipeline"]
features = bundle["feature_columns"]
attacks = bundle["attack_names"]

def predict_attack(feature_rows):
    """feature_rows: pandas DataFrame containing the 20 runtime feature columns."""
    X = feature_rows[features]
    predictions = model.predict(X)
    return pd.DataFrame(predictions, columns=attacks, index=feature_rows.index)

if __name__ == "__main__":
    sample = pd.read_csv("processed/model_features_only.csv").head(10)
    print(predict_attack(sample).to_string(index=False))
