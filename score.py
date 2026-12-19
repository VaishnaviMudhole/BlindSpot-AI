import json
from pathlib import Path

def load(file):
    return json.loads(Path(file).read_text(encoding='utf-8'))

def assess(row):
    expected = json.loads(row["completion"])["findings"]
    fields = {"category","evidence","criterion_id","question","explanation"}
    labels = {"missing_information","hidden_assumption","unsupported_claim","contradiction"}
    result = dict(json_valid=False, wrapped=False, schema=False, strict_categories=False, normalized_categories=False, clean_correct=False, quotations=0, grounded=0)
    try:
        parsed = json.loads(row["prediction"])
        result["json_valid"] = True
        findings = parsed["findings"] if isinstance(parsed, dict) else parsed
        if not isinstance(findings,list) or not all(isinstance(f,dict) and isinstance(f.get("category"),str) for f in findings):
            return result
        result["wrapped"] = isinstance(parsed,dict)
        matched = {f['category'] for f in findings} == {f['category'] for f in expected}
        result["strict_categories"] = result["wrapped"] and matched
        result["normalized_categories"] = matched
        result["clean_correct"] = result["wrapped"] and not expected and not findings
        valid = result["wrapped"] and set(parsed)=={"findings"}
        for f in findings:
            valid &= set(f)==fields and f["category"] in labels and all(isinstance(f.get(k),str) and f[k].strip() for k in ["explanation","question"])
            quotes = f.get('evidence')
            if not isinstance(quotes,list) or not all(isinstance(q,str) and q.strip() for q in quotes):
                valid=False
                continue
            result["quotations"]+=len(quotes)
            result["grounded"]+=sum(q in row["prompt"].split("Proposal:\n")[-1] for q in quotes)
            if f['category']=='missing_information':
                valid &= not quotes and isinstance(f.get("criterion_id"),str) and bool(f["criterion_id"])
            else:
                valid &= f.get("criterion_id") is None and len(quotes)>=(2 if f["category"]=="contradiction" else 1)
        result['schema']=valid
    except (ValueError,TypeError,KeyError):
        pass
    return result

import sys
rows=json.loads(Path(sys.argv[1] if len(sys.argv)>1 else 'benchmark.json').read_text(encoding='utf8'))
keys=['completion','baseline','blindspot']
def fs(r,k):
 x=json.loads(r[k]);return x if isinstance(x,list) else x['findings']

import csv
labels=['missing_information','contradiction','unsupported_claim','hidden_assumption']
assert len(rows)==10 and len(set(r['prompt'] for r in rows))==10
def labels_for(r,k):
 return {f['category'] for f in fs(r,k)}
def ids(r,k):
 return {f['criterion_id'] for f in fs(r,k) if f['category']==labels[0]}
def score(a,b):
 tp,fp,fn=[len(t) for t in (a&b,b-a,a-b)]
 return [tp,fp,fn]+[round(100*n/d,1) if d else None for n,d in [(tp,tp+fp),(tp,len(a)),(2*tp,len(a)+len(b))]]
def allpairs(k,fn=labels_for):
 return {(r['id'],v) for r in rows for v in fn(r,k)}
data=[];metrics=[]
for k in keys[1:]:
 out=[]
 for r in rows:
  rec={j:r[j] for j in ['prompt','id','completion']}
  rec['prediction']=r[k]
  rec['checks']=assess(rec)
  out.append(rec)
 data.append(out)
 print(k,{m:sum(r['checks'][m] for r in out) for m in out[0]['checks']},sum(len(fs(r,k)) for r in rows if not fs(r,"completion")))
 for label in ['Overall']+labels+['Missing criterion ID']:
  fn=ids if label=='Missing criterion ID' else labels_for
  a,b=[allpairs(key,fn) for key in ['completion',k]]
  if label in labels:a,b=[{pair for pair in s if pair[1]==label} for s in (a,b)]
  metrics.append([k,label,*score(a,b)])
  print(metrics[-1])
with open(Path(sys.argv[1]).with_suffix('.audit.csv') if len(sys.argv)>1 else 'BlindSpot_audit.csv','w',newline='') as f:
 w=csv.writer(f,lineterminator='\n');w.writerow(['Model','Measure','TP','FP','FN','Precision %','Recall %','F1 %']);w.writerows(metrics)
