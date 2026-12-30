"""Regenerate web aggregates from the exact UCI training dataset and measured results."""
import csv, hashlib, io, json, urllib.request, zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parent
r=json.loads((ROOT/'results.json').read_text())
with urllib.request.urlopen(r['dataset']['source'],timeout=60) as response:
    blob=response.read()
with zipfile.ZipFile(io.BytesIO(blob)) as outer:
    with zipfile.ZipFile(io.BytesIO(outer.read('student.zip'))) as inner:
        raw=inner.read('student-por.csv')
if hashlib.sha256(raw).hexdigest()!=r['dataset']['sha256']:
    raise ValueError('Dataset hash differs from recorded experiment.')
rows=list(csv.DictReader(io.StringIO(raw.decode()),delimiter=';'))
assert len(rows)==r['dataset']['rows']
r['distribution']=[sum(int(x['G3'])==i for x in rows) for i in range(21)]
r['studytime']=[]
for i in range(1,5):
    group=[x for x in rows if int(x['studytime'])==i]
    r['studytime'].append({'category':i,'count':len(group),'mean':sum(int(x['G3']) for x in group)/len(group)})
(ROOT/'docs'/'analytics.json').write_text(json.dumps(r,indent=2)+'\n')
