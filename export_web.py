"""Export the trained models to docs/model.json for the browser demo."""
import json
import sys
from pathlib import Path
import joblib
from train import ROOT, SCENARIOS


def export(model_dir):
    result = {}
    for scenario in SCENARIOS:
        pipeline = joblib.load(Path(model_dir) / f"model-{scenario}.joblib")["pipeline"]
        pre, model = pipeline.named_steps["preprocess"], pipeline.named_steps["model"]
        numeric, categorical = pre.transformers_[0][2], pre.transformers_[1][2]
        scaler = pre.named_transformers_["num"].named_steps["scale"]
        encoder = pre.named_transformers_["cat"].named_steps["onehot"]
        entry = {
            "numeric": numeric, "mean": scaler.mean_.tolist(), "scale": scaler.scale_.tolist(),
            "categorical": categorical, "categories": [c.tolist() for c in encoder.categories_],
        }
        if hasattr(model, "coef_"):
            entry.update(coef=model.coef_.tolist(), base=float(model.intercept_))
        else:
            boosting = hasattr(model, "learning_rate")
            estimators = model.estimators_.ravel() if boosting else model.estimators_
            trees = []
            for estimator in estimators:
                t = estimator.tree_
                trees.append([t.children_left.tolist(), t.children_right.tolist(), t.feature.tolist(),
                              t.threshold.tolist(), t.value.ravel().tolist()])
            entry.update(base=float(model.init_.constant_.ravel()[0]) if boosting else 0.0,
                         weight=model.learning_rate if boosting else 1.0 / len(trees), trees=trees)
        result[scenario] = entry
    out = ROOT / "docs" / "model.json"
    out.write_text(json.dumps(result, separators=(",", ":")))


if __name__ == "__main__":
    export(sys.argv[1] if len(sys.argv) > 1 else ROOT)
