import base64, io, json, os, threading
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse
from pypdf import PdfReader
from review import review
ROOT=Path(__file__).resolve().parent
LOCK=threading.Lock()
engine=None

def handle(kind,data):
    if kind=='status':return {'ready':engine is not None}
    if kind=='pdf':
        raw=base64.b64decode(data['file'],validate=True)
        if len(raw)>5242880:raise ValueError('File exceeds 5 MB.')
        doc=PdfReader(io.BytesIO(raw))
        if len(doc.pages)>30:raise ValueError('Please select at most 30 pages.')
        return {'text':'\n\n'.join(p.extract_text() or '' for p in doc.pages)}
    if kind!='review' or engine is None:raise ValueError('Live model unavailable.')
    prompt=review(data['check'],data['text'])
    if len(prompt)>16000:raise ValueError('Use a shorter proposal and checklist (under 15,500 characters).')
    with LOCK:raw=engine(prompt)
    try:
        fs=json.loads(raw)['findings']
        assert isinstance(fs,list)
        for f in fs:
            assert f['category'] in ['missing_information','unsupported_claim','contradiction','hidden_assumption']
            assert isinstance(f['evidence'],list) and all(isinstance(q,str) and q for q in f['evidence'])
            assert all(isinstance(f[k],str) and f[k] for k in ['question','explanation'])
            assert f['criterion_id'] is None or isinstance(f['criterion_id'],str)
    except (ValueError,KeyError,TypeError,AssertionError):
        raise ValueError('Model output was incomplete or malformed. Try a shorter checklist.')
    return {'findings':fs}

class Handler(BaseHTTPRequestHandler):
    def send(self,code,mime,data):
        self.send_response(code)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(data)
    def do_GET(self):
        file=urlparse(self.path).path.strip('/') or 'index.html'
        if file not in ['index.html','app.js','editor.js','icons.js','style.css','benchmark.json','attendance.json']:
            return self.send_error(404)
        mime={'html':'text/html','js':'text/javascript','json':'application/json','css':'text/css'}[file.split('.')[-1]]
        self.send(200,mime+'; charset=utf-8',(ROOT/file).read_bytes())
    def do_POST(self):
        if self.headers.get('Content-Type')!='application/json' or self.headers.get('Host') not in ['127.0.0.1:7865','localhost:7865']:return self.send_error(403)
        size=int(self.headers.get('Content-Length','0'))
        if not 0<size<7500000:return self.send_error(413)
        try:res=handle(self.path.strip('/'),json.loads(self.rfile.read(size)))
        except Exception as e:res={'error':str(e)[:240]}
        self.send(200,'application/json',json.dumps(res).encode())

if __name__=='__main__':
    import sys
    if '--live' in sys.argv:
        from review import load,generate
        processor,model=load()
        engine=lambda prompt:generate(processor,model,prompt)
    print('Open http://127.0.0.1:7865',flush=True)
    ThreadingHTTPServer(('127.0.0.1',7865),Handler).serve_forever()
