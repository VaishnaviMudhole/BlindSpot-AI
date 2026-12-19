from pathlib import Path
import json,base64,gzip
def read(f):return Path(f).read_text(encoding='utf-8-sig')
html=read('index.html').replace('<link rel="stylesheet" href="style.css">','<style>'+read('style.css')+'</style>')
html=html.split('<script src=')[0]+'<script>window.SAVED='+read('benchmark.json').replace('</','<\\/')+';\n'+'\n'.join(read(f) for f in ('icons.js','app.js','editor.js'))+'</script></body></html>'
html=html.replace('const titles=', 'window.ATTENDANCE='+read('attendance.json')+';const titles=')
Path('BlindSpot.html').write_text(html,encoding='utf8')
cell="""%pip install -q pypdf
from google.colab import output
from IPython.display import HTML, JSON, display
import base64,gzip
assert 'processor' in globals() and hasattr(globals().get('model'),'disable_adapter'), 'Load BlindSpot first'
assert any('lora_' in n for n,_ in model.named_parameters())
"""+read('review.py').split('if __name__')[0]+read('server.py').split('class Handler')[0].replace('from review import review','').replace('ROOT=Path(__file__).resolve().parent','')+"""
from transformers import StoppingCriteria,StoppingCriteriaList
model.eval()
import time,uuid
if globals().get('_bs_job',{}).get('running'):
    raise RuntimeError('Wait for the current review to finish before reconnecting')
_bs_job=globals().get('_bs_job',{})
def partial_findings(text):
    # Only display fully decoded objects, never partial JSON strings.
    import re
    match=re.match(r'\\s*\\{\\s*"findings"\\s*:\\s*\\[',text)
    if not match:return []
    pos=match.end()
    found=[]
    while pos<len(text):
        while pos<len(text) and text[pos] in ' ,\\n\\r\\t':pos+=1
        try: item,pos=json.JSONDecoder().raw_decode(text,pos)
        except ValueError:break
        if not isinstance(item,dict):break
        if isinstance(item.get('explanation'),str) and isinstance(item.get('category'),str):
            found.append({'category':item['category'],'explanation':item['explanation']})
    return found
class Progress(StoppingCriteria):
    def __init__(self,job):
        self.job=job
    def __call__(self,input_ids,scores,**kw):
        self.job['tokens']+=1
        if self.job.get('cancelled'):return True
        n=self.job['tokens']
        if n%32==0:
            text=processor.decode(input_ids[0,-n:].tolist(),skip_special_tokens=True).strip()
            self.job['partial']=partial_findings(text)
            if text.endswith('}'):
                try: obj=json.loads(text)
                except ValueError:return False
                return isinstance(obj,dict) and isinstance(obj.get('findings'),list)
        return False
def run_review(job,data):
    try:
        start=time.monotonic()
        job['result']=dict(handle('review',data),seconds=round(time.monotonic()-start,2),tokens=job['tokens'])
        print('BlindSpot review complete in',job['result']['seconds'],'seconds. Run print(_bs_job["result"]) to recover it if needed.')
    except Exception as exc:
        job['result']={'error':str(exc)[:240]}
    finally:
        job['running']=False
def route(kind,data):
    global _bs_job
    if kind=='status':
        if model.device.type!='cuda':return {'error':'Select a T4 and reload the model.'}
        return {'ready':True}
    if kind=='start':
        if _bs_job.get('running'):return {'error':'A review is already running. Wait a moment.'}
        job={'id':uuid.uuid4().hex,'tokens':0,'running':True}
        _bs_job.clear()
        _bs_job.update(job)
        job=_bs_job
        threading.Thread(target=run_review,args=(job,data),daemon=True).start()
        return {'id':job['id']}
    if kind in ('poll','cancel'):
        if data.get('id')!=_bs_job.get('id'):return {'error':'Review expired. Start a new review.'}
        if 'result' in _bs_job and 'findings' in _bs_job['result']:return _bs_job['result']
        if kind=='cancel' and _bs_job.get('running'):_bs_job['cancelled']=True
        if _bs_job.get('cancelled'):return {'error':'Review stopped.'}
        return _bs_job.get('result',{'tokens':_bs_job['tokens'],'partial':_bs_job.get('partial',[])})
    return handle(kind,data)
engine=lambda prompt:generate(processor,model,prompt,stopping_criteria=StoppingCriteriaList([Progress(_bs_job)]))
def callback(kind,data):
    try: return JSON(route(kind,data))
    except Exception as exc: return JSON({'error':str(exc)[:240]})
for kind in ['pdf','status','start','poll','cancel']:
    output.register_callback('blindspot.'+kind,lambda data,k=kind:callback(k,data))
page=gzip.decompress(base64.b64decode(
"""+'\n'.join('    '+repr(line) for line in __import__('textwrap').wrap(base64.b64encode(gzip.compress(html.encode(),mtime=0)).decode(),96))+"""
)).decode()
display(HTML(page.replace('<script>window.SAVED','<script>window.BLINDSPOT_COLAB=true;window.SAVED')))
"""
Path('Connect_Colab.txt').write_text(cell,encoding='utf8')
script=cell.split('\n',1)[1]
compile(script,'BlindSpot_Connect.py','exec')
Path('BlindSpot_Connect.py').write_text(script,encoding='utf8')
setup="""%pip install -q transformers==5.27.1 accelerate peft pypdf safetensors
"""
load="""import torch
from transformers import AutoProcessor,AutoModelForMultimodalLM
from peft import PeftModel
assert torch.cuda.is_available(), 'Choose a GPU runtime'
if 'model' in globals():
    raise RuntimeError('Model already loaded. Use cell 3 for this notebook or restart with a fresh GPU session.')
else:
    processor=AutoProcessor.from_pretrained('Qwen/Qwen3.5-4B')
    base=AutoModelForMultimodalLM.from_pretrained('Qwen/Qwen3.5-4B',dtype=torch.float16,device_map={'':0})
    model=PeftModel.from_pretrained(base,'Vaishnavidm/BlindSpot-AI-4B',autocast_adapter_dtype=False).eval()
print(model.active_adapter,model.device)
"""
cells=[]
for i,s in enumerate(['# BlindSpot AI - Live review\nUse a fresh T4 GPU. Run the three code cells in order. The last cell opens the app inside this notebook. Colab processes live inputs in the cloud. Use New review to test your own text. Saved examples are clearly labeled.',''.join(setup),load,cell]):
 c={'cell_type':'markdown' if not i else 'code','source':s.splitlines(True),'metadata':{}}
 if i:
    compile('\n'.join(l for l in s.splitlines() if not l.startswith('%pip')),'cell','exec')
    c.update(execution_count=None,outputs=[])
 cells.append(c)
Path('BlindSpot_Live.ipynb').write_text(json.dumps(dict(nbformat=4,nbformat_minor=4,cells=cells,metadata={'accelerator':'GPU','kernelspec':{'name':'python3','display_name':'Python 3'}})),encoding='utf8')
