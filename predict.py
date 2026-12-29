"""Synthetic demonstration only; not for decisions about real students."""
import argparse
import json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from train import ROOT, SCENARIOS, CAT

DEMO = {"traveltime": 2, "studytime": 3, "failures": 0, "schoolsup": "no",
        "famsup": "yes", "paid": "no", "activities": "yes", "higher": "yes",
        "internet": "yes", "nursery": "yes", "G1": 13, "G2": 14}

def validate(record, scenario):
    features = SCENARIOS[scenario]
    bounds = {"traveltime": (1,4), "studytime": (1,4), "failures": (0,3),
              "G1": (0,20), "G2": (0,20)}
    for name in features:
        if name not in record:
            raise ValueError(f"Missing field: {name}")
        val = record[name]
        if name in CAT:
            if val not in ("yes","no"):
                raise ValueError(f"{name} must be yes/no")
        else:
            low, high = bounds[name]
            if type(val) is not int or not low <= val <= high:
                raise ValueError(f"{name} must be an integer in {low}–{high}")
    return pd.DataFrame([{k: record[k] for k in features}])

def predict(record, scenario, model_dir=ROOT):
    frame = validate(record, scenario)
    path = Path(model_dir) / f"model-{scenario}.joblib"
    if not path.exists():
        raise FileNotFoundError("Train first using python train.py")
    # Load only your locally trained, trusted model file.
    model = joblib.load(path)
    return float(np.clip(model["pipeline"].predict(frame)[0], 0, 20))

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scenario", choices=SCENARIOS, default="early")
    parser.add_argument("--input", type=Path, help="JSON record with fictional inputs")
    args = parser.parse_args()
    record = json.loads(args.input.read_text()) if args.input else DEMO
    print(f"Research-only synthetic demonstration: {predict(record, args.scenario):.2f}/20")

if __name__ == "__main__":
    main()
