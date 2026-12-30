"""Regenerate web aggregates from the training dataset and measured results."""
import hashlib
import json
from train import ROOT, FILES, load_data

df = load_data()
r = json.loads((ROOT / "results.json").read_text())
if hashlib.sha256(b"".join((ROOT / f).read_bytes() for f in FILES.values())).hexdigest() != r["dataset"]["sha256"]:
    raise ValueError("Dataset hash differs from recorded experiment.")
r["distribution"] = [int((df.G3 == i).sum()) for i in range(21)]
r["studytime"] = [{"category": int(k), "count": int(len(g)), "mean": float(g.G3.mean())} for k, g in df.groupby("studytime")]
(ROOT / "docs" / "analytics.json").write_text(json.dumps(r, indent=2) + "\n")
