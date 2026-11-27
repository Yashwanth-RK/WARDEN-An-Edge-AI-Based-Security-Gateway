"""Convert the scikit-learn random forests (.pkl) to plain JSON so the Node dashboard can run them
without Python.   Usage (needs scikit-learn + joblib, only for this one-time step):
    python export_models.py
Only load .pkl files you trust: unpickling can run code."""
import json, sys, joblib, numpy as np

def dump(pkl, out):
    m = joblib.load(pkl)
    trees = []
    for e in m.estimators_:
        t = e.tree_
        v = t.value[:, 0, :]
        v = v / v.sum(axis=1, keepdims=True)                 # class fractions per node (what predict_proba averages)
        leaf = t.children_left == -1
        trees.append({
            "f": t.feature.tolist(),                          # -1 on leaves
            "t": [float(x) for x in t.threshold],
            "l": t.children_left.tolist(),
            "r": t.children_right.tolist(),
            "v": [[round(float(p), 6) for p in row] if lf else None for row, lf in zip(v, leaf)],
        })
    json.dump({"features": [str(x) for x in m.feature_names_in_],
               "classes": [int(c) for c in m.classes_], "trees": trees}, open(out, "w"), separators=(",", ":"))
    print(out, "trees:", len(trees), "classes:", list(m.classes_), "features:", list(m.feature_names_in_))

dump("pdm_spindle_model_robust.pkl", "pdm_robust.json")
dump("spindle_rf_model.pkl", "spindle_rf.json")
