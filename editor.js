function edit(reuse){
 if(busy)return
 draft=reuse?{title:current.title,text:current.text,check:current.check}:{title:'',text:'',check:'R1: Define what works without an internet connection.\nR2: Explain how user data is protected.\nR3: Support performance claims with test results.'}
 editor()
}
function editor(){
 nav(0);let d=draft
 $('app').innerHTML=hero('New review','Add a proposal and define what BlindSpot should check.',btn(icon('ArrowLeft')+'Back to review','draft=null;render()'))+
 '<div class="grid"><article class="card pad"><div class="spread"><h2>Proposal</h2>'+btn(icon('Upload',16)+'Upload file',"$('file').click()")+'</div><input hidden id="file" type="file" accept=".pdf,.txt,.md" onchange="upload(this.files[0])"><p>Text, Markdown or text-based PDF · up to 5 MB</p><label for="title">Project name</label><input id="title" maxlength="120" placeholder="Untitled proposal" value="'+esc(d.title)+'" oninput="draft.title=this.value"><label for="text">Proposal text</label><textarea id="text" rows="11" placeholder="Paste the project details here…" oninput="draft.text=this.value">'+esc(d.text)+'</textarea></article><article class="card pad"><h2>'+icon('ListChecks',20)+' Review checklist</h2><p>Use one requirement per line. Edit the starter criteria to fit your project.</p><textarea id="check" aria-label="Checklist" rows="8" oninput="draft.check=this.value">'+esc(d.check)+'</textarea><p>'+(ready?'Identical inputs reuse this session’s result. Edit the text or checklist for a new model review.':'Preview mode. Use the Live notebook on a GPU for custom proposals. You can also load a saved review.')+'</p><div class="actions">'+btn('Saved reviews','cases()')+(ready?'<button id="analyze" class="primary" onclick="analyze()">'+icon('Sparkles')+'Analyze proposal</button>':btn('How to connect','about()','primary'))+'</div><div id="progress" aria-live="polite"></div><div id="error" class="warn" role="alert"></div></article></div>'
}
async function call(kind,body={}){
 if(colab){
  let timeout,result
  try{
   result=await Promise.race([google.colab.kernel.invokeFunction('blindspot.'+kind,[body],{}),new Promise((_,fail)=>{timeout=setTimeout(()=>fail(Error('Colab did not respond. Check the runtime, then run only the app cell again.')),kind==='pdf'?30000:15000)})])
  }finally{clearTimeout(timeout)}
  let x=result.data?.['application/json'];if(!x)throw Error('Reconnect your runtime and run the app cell again.');if(x.error)throw Error(x.error);return x
 }
 if(offline)throw Error('Please start the local server for PDF support.')
 let r=await fetch('/'+kind,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 let x=await r.json();if(x.error)throw Error(x.error);return x
}
async function upload(file){
 if(!file)return
 const d=draft
 try{
 if(file.size>5*1024*1024)throw Error('The file must be under 5 MB.')
 let text
 if(/\.pdf$/i.test(file.name)){
  let url=await new Promise((ok,fail)=>{let f=new FileReader;f.onload=()=>ok(f.result);f.onerror=fail;f.readAsDataURL(file)})
  text=(await call('pdf',{file:url.split(',')[1]})).text
 }else if(/\.(txt|md)$/i.test(file.name))text=await file.text()
 else throw Error('Choose a PDF, Markdown or text file.')
 if(!text.trim())throw Error('No text found. Paste the proposal or choose a searchable PDF.')
 if(d===draft&&!busy){d.text=text;d.title=file.name.replace(/\.[^.]+$/,'');editor()}
 }catch(e){notify(e.message)}
}
async function liveReview(payload,b){
 if(!colab)return call('review',payload)
 const start=Date.now()
 let message='Contacting Colab',job
 const tick=()=>{b.textContent=message+' · '+Math.floor((Date.now()-start)/1000)+'s'}
 tick()
 const timer=setInterval(tick,1000)
 const stop=document.createElement('button')
 stop.textContent='Stop'
 try{
  job=await call('start',payload)
  message='Waiting for first token'
  b.after(stop)
  stop.onclick=()=>{stop.disabled=true;call('cancel',job).catch(()=>{})}
  while(Date.now()-start<480000){
   await new Promise(ok=>setTimeout(ok,800))
   const r=await call('poll',job)
   if(Array.isArray(r.findings))return r
   if(r.tokens)message=r.tokens+' tokens generated'
   else if(Date.now()-start>20000)message='Waiting for Colab · check _bs_job in a new cell'
   if(r.partial?.length) $('progress').innerHTML='<p>Preliminary findings · still reviewing</p>'+r.partial.map(f=>'<div class="question"><b>'+esc(f.category.replaceAll('_',' '))+'</b><br>'+esc(f.explanation)+'</div>').join('')
   tick()
  }
  call('cancel',job).catch(()=>{})
  throw Error('Review timed out. Try a shorter proposal.')
 }finally{clearInterval(timer);stop.remove()}
}
async function analyze(){
 if(busy)return
 const x={...draft}, lines=x.check.split('\n').map(t=>t.trim().replace(/^R\d+\s*[:.)-]?\s*/i,'')).filter(Boolean)
 if(!x.text.trim()||!lines.length)return notify('Add proposal text and at least one checklist item.')
 busy=true;const fields=document.querySelectorAll('#app input,#app textarea,#app button');fields.forEach(e=>e.disabled=true);const b=$('analyze');b.disabled=true;b.innerHTML='<span class="spin">'+icon('LoaderCircle')+'</span> Reviewing…'
 $('error').textContent=''
 let check=lines.map((s,i)=>'R'+(i+1)+': '+s).join('\n')
 try{
 const started=performance.now()
 const match=historyRows.find(r=>r.text===x.text&&r.check===check&&!r.cached)
 const result=match?{findings:match.fs}:await liveReview({text:x.text,check},b)
 const timing=match?'Reused exact input':((performance.now()-started)/1000).toFixed(1)+'s total'+(result.seconds?' ('+result.seconds+'s model)':'')
 current={title:x.title.trim()||'Untitled proposal',text:x.text,check,fs:result.findings,timing,cached:!!match,done:new Set(),saved:false}
 historyRows.unshift(current);draft=null;reset();render()
 }catch(e){$('progress').replaceChildren();$('error').textContent=e.message;b.disabled=false;b.innerHTML='Retry review'}
 finally{fields.forEach(e=>e.disabled=false);busy=false}
}
function historyView(){nav(2);$('app').innerHTML=hero('Review history','Live reviews stay in this tab until you reload.',btn(icon('Plus')+'New review','edit(false)','primary'))+'<article class="card pad">'+(historyRows.length?historyRows.map((x,i)=>btn(esc(x.title)+'<span>'+x.fs.length+' findings '+icon('ChevronRight')+'</span>','current=historyRows['+i+'];draft=null;reset();render()','case')).join(''):'<h2>No live reviews yet</h2><p>Saved benchmark examples are available separately.</p>'+btn('Browse examples','cases()'))+'</article>'}
function bench(){
 nav(1)
 const ms=[['Category F1',57.1,62.5],['Recall',61.5,76.9],['Precision',53.3,52.6],['Strict schema',10,100],['Clean acceptance',0,0]]
 $('app').innerHTML=hero('Model benchmarks','10 paired proposals · 6 with labeled issues and 4 labeled clean',btn(icon('BookOpen')+'Explore cases','cases()'))+
 '<div class="grid"><article class="card pad"><h2>Qwen vs. BlindSpot</h2><p>Each proposal and issue category counts once.</p>'+ms.map(([label,a,b])=>'<h3>'+label+'</h3><div class="metric">Qwen '+a+'%<div class="track gray"><div style="width:'+a+'%"></div></div>BlindSpot '+b+'%<div class="track"><div style="width:'+b+'%"></div></div></div>').join('')+'</article><article class="card pad"><h2>Where to be careful</h2><p>BlindSpot recovered 10 of 13 expected category labels and added 9 extra labels. Qwen recovered 8 and added 7. Both models flagged all four clean proposals and missed all three hidden-assumption labels.</p><p>All 14 BlindSpot quotes appeared in the source. A matching quote can still support the wrong conclusion. These synthetic cases are a small pilot.</p><h3>Inspect saved responses</h3>'+examples.map((x,i)=>btn(esc(x.title)+'<span>'+x.fs.length+' findings '+icon('ChevronRight')+'</span>','loadCase('+i+')','case')).join('')+'</article></div>'
}
async function init(){
 $('wave').innerHTML='<svg viewBox="0 0 1500 300" preserveAspectRatio="none" fill="none">'+Array.from({length:38},(_,i)=>'<path stroke="#8982ee" opacity=".22" stroke-width=".85" d="M 390 '+(165+i*4)+' C 790 '+(170-i*7)+' 810 '+(-100+i*10)+' 1140 '+(55+i*4)+' S 1490 '+(25-i*5)+' 1640 '+(-40+i*4)+'"/>').join('')+'</svg>'
 const rows=window.SAVED||await (await fetch('/benchmark.json')).json()
 examples=rows.map((r,i)=>{const [a,text]=r.prompt.replaceAll('\r','').split('\n\nProposal:\n');return {title:titles[i],check:a.split('Checklist:\n')[1],text,fs:JSON.parse(r.blindspot).findings,saved:true,done:new Set()}})
 loadCase(5)
 const attendance=window.ATTENDANCE||await (await fetch('/attendance.json')).json()
 demo={...attendance,fs:attendance.findings,done:new Set(),saved:true,demo:true,timing:'314 tokens · 157.73s original run'}
 if(!draft&&current===examples[5])showDemo()
 if(!offline){
  $('status').textContent='Connecting…'
  try{ready=!!(await call('status')).ready}
  catch(e){notify(e.message)}
 }
 updateStatus()
}
init().catch(e=>{$('app').textContent='Could not open workspace. '+e.message})
