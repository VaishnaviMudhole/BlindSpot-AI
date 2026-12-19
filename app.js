const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=(n,s=18)=>'<svg aria-hidden="true" class="icon" width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+icons[n].map(([tag,props])=>'<'+tag+' '+Object.entries(props).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'
const btn=(label,act,cls='')=>'<button type="button" class="'+cls+'" onclick="'+act+'">'+label+'</button>'
const types=['contradiction','missing_information','unsupported_claim','hidden_assumption'], names=['Contradiction','Missing information','Unsupported claim','Hidden assumption'],symbols=['GitCompareArrows','FileQuestionMark','TriangleAlert','Lightbulb']
const titles=['Retail analytics','Account and returns policy','LogiRoute delivery','Route optimization','PathFinder navigation','Order management policy','MARCUS learning','OmniTransit smart grid','MARCUS accounting','UrbanFlow transit']
const colab=!!window.BLINDSPOT_COLAB, offline=location.protocol==='file:'&&!colab
let demo,examples=[],current,historyRows=[],active=0,focus=0,filter='all',tab=0,ready=false,busy=false,timer,draft=null
const modal=$('modal')
function notify(text){$('toast').textContent=text;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3200)}
function show(title,html){modal.innerHTML='<div class="spread"><h2>'+title+'</h2>'+btn(icon('X'),'modal.close()','ghost')+'</div>'+html;modal.showModal()}
function about(){show('BlindSpot AI · 4B','<p>Qwen3.5-4B with a LoRA adapter trained in Adaption AutoScientist.</p><p>'+(ready?'Live inference is connected. New proposals run in your '+(colab?'Colab runtime.':'Python process.'):'You are viewing saved model responses. To analyze new proposals, open the included BlindSpot Live notebook on a GPU or use the provided cell in your active Colab session.')+'</p><p>Review all suggestions. BlindSpot flagged every clean proposal in the ten-case pilot.</p><a class="btn" target="_blank" rel="noopener" href="https://huggingface.co/Vaishnavidm/BlindSpot-AI-4B">Model card '+icon('ArrowUpRight')+'</a>')}
function updateStatus(){$('status').innerHTML='<i class="dot '+(ready?'live':'')+'"></i>'+(ready?'Model connected':'Saved examples')+icon('ChevronDown',15)}
function nav(n){active=n;$('nav').innerHTML=['Workspace','Benchmarks','History'].map((x,i)=>btn(icon(['Layers','ChartNoAxesColumn','History'][i])+x,'go('+i+')',n===i?'active':'')).join('')}
function go(n){if(busy)return notify('Review in progress');modal.close();if(!n){if(draft)editor();else render()}else if(n===1)bench();else historyView()}
function loadCase(i){if(busy)return;modal.close();current=examples[i];draft=null;reset();render()}
function reset(){focus=0;tab=0;filter='all'}
function showDemo(){if(busy||!demo)return;modal.close();current=demo;draft=null;reset();render()}
function cases(){show('Saved model examples',(demo?btn('Smart Campus Attendance · saved demo','showDemo()','case'):'')+'<p>Real responses from the 10-proposal benchmark.</p>'+examples.map((x,i)=>btn(esc(x.title)+'<span class="muted">'+x.fs.length+' findings '+icon('ChevronRight',15)+'</span>','loadCase('+i+')','case')).join(''))}
function hero(title,sub,actions){return '<div class="hero spread"><div><h1>'+esc(title)+'</h1><p>'+esc(sub)+'</p></div><div class="actions">'+actions+'</div></div>'}
function criteriaFor(x){
 return x.check.split(/\n|,\s*(?=R\d+\s*\()/).map(t=>t.trim()).filter(Boolean).map(t=>{
  const id=t.match(/^R\d+\b/i)?.[0]||''
  return {id,label:t.slice(id.length).replace(/^:\s*/,'').trim()}
 })
}
function gapContext(f,rule){
 // Context helps navigation only. Never add derived text to model evidence.
 const stop=new Set('the and for any but are has its can not has from into was how when regarding contain this that with from must should proposal system provide required include specify explicitly requirement states mentions missing information defined specific details their without does have only using about under'.split(' '))
 const words=s=>new Set((s.toLowerCase().match(/[a-z]{3,}|\d+/g)||[]).filter(w=>!stop.has(w)))
 const direct=words(rule),explain=words(f.explanation)
 let best=null,score=0
 for(const part of current.text.matchAll(/[^.!?\n]+[.!?]*/g)){
  const t=part[0].trim()
  if(!t||t.length>650)continue
  let points=0,shared=0
  for(const w of words(t)){
   if(direct.has(w))points+=2
   if(explain.has(w)){points++;shared++}
  }
  if(shared>=2&&points>=3&&points>score){
   score=points
   const a=part.index+part[0].indexOf(t)
   best={a,b:a+t.length,i:focus,context:true}
  }
 }
 return best
}
function highlight(criteria){
 const t=current.text,spans=[],f=current.fs[focus]
 const gap=f?.category==='missing_information'
 const rule=gap&&criteria.find(c=>c.id&&c.id===f.criterion_id)
 const related=gap&&gapContext(f,rule?.label||'')
 let banner=''
 if(gap){
  banner='<button class="gapbox c1" onclick="showRule()"><b>'+icon('FileQuestionMark',16)+' Missing information · '+esc(f.criterion_id||'Checklist')+'</b><span>'+esc(rule?.label||f.question)+'</span><small>'+(related?'Amber text shows related context, not quoted evidence.':'No matching passage found. Check the requirement.')+'</small></button>'
  if(related)spans.push(related)
 }
 current.fs.forEach((item,i)=>{
  if(item.category==='missing_information'||(filter!=='all'&&filter!==item.category))return
  for(const q of item.evidence){
   const a=t.indexOf(q),b=a+q.length
   if(q&&a>=0&&!(related&&a<related.b&&b>related.a))spans.push({a,b,i})
  }
 })
 spans.sort((u,v)=>u.a-v.a);let at=0,s=''
 for(const {a,b,i,context} of spans){
  if(a<at)continue
  s+=esc(t.slice(at,a))+'<mark '+(context?'title="Related context only" ':'')+'role="button" tabindex="0" onkeydown="if(event.key===\'Enter\')this.click()" onclick="jump('+i+')" class="c'+types.indexOf(current.fs[i].category)+(focus===i?' on':'')+'">'+esc(t.slice(a,b))+'</mark>';at=b
 }
 return banner+'<div class="text">'+s+esc(t.slice(at))+'</div>'
}
function showRule(){
 tab=1;render()
 document.querySelector('.criterion.hit')?.scrollIntoView({block:'nearest',behavior:'smooth'})
}
function selectFinding(i){
 focus=focus===i?-1:i
 if(current.fs[focus]?.category!=='missing_information')tab=0
 render()
 if(focus>=0)document.querySelector('.criterion.hit, .gapbox, mark.on')?.scrollIntoView({block:'nearest',behavior:'smooth'})
}
function jump(i){focus=i;filter='all';render();$('f'+i)?.scrollIntoView({block:'nearest',behavior:'smooth'})}
function source(){
 const x=current
 let criteria=criteriaFor(x)
 return '<article class="card"><div class="tabs">'+btn(icon('FileText')+'Proposal','tab=0;render()',tab===0?'active':'')+btn(icon('ListChecks')+'Checklist <span class="count">'+criteria.length+'</span>','tab=1;render()',tab===1?'active':'')+btn(icon('Pencil',15)+' Edit','edit(true)','ghost')+'</div><div class="doc"><div class="spread"><span class="tag">'+icon(x.saved?'BookOpen':'Sparkles',15)+(x.saved?'Saved model output':x.cached?'Cached model output':'Live model output')+'</span>'+(x.saved?btn('Switch example '+icon('ChevronDown',15),'cases()','ghost mini'):'')+'</div><h2>'+esc(x.title)+'</h2><div class="meta">'+icon('FileText',15)+(x.timing?esc(x.timing)+' · ':'')+x.text.trim().split(/\s+/).length+' words &nbsp;·&nbsp; '+criteria.length+' checklist items</div>'+
 (tab?criteria.map(({id,label})=>{
  const i=x.fs.findIndex(f=>id&&f.category==='missing_information'&&f.criterion_id===id)
  const inner='<b>'+esc(id)+'</b>'+esc(label)
  return i<0?'<div class="criterion">'+inner+'</div>':btn(inner+'<small>Missing information</small>','jump('+i+')','criterion gaprule c1 '+(x.fs[focus]?.criterion_id===id?'hit':''))
 }).join(''):highlight(criteria))+
 '</div><div class="legend">'+names.map((n,i)=>'<span class="c'+i+'">'+n+'</span>').join('')+'</div></article>'
}
function finding(f,i){
 const k=types.indexOf(f.category),open=focus===i,done=current.done.has(i)
 const evidence=f.evidence.map(q=>'<div>'+(current.text.includes(q)?'':'<b>Unverified quote · </b>')+esc(q)+'</div>').join('')
 let hint=f.criterion_id?'Checklist '+esc(f.criterion_id):f.evidence.length+' evidence '+(f.evidence.length===1?'quote':'quotes')
 return '<div id="f'+i+'" class="item c'+k+(open?' open':'')+'"><button class="toggle" aria-expanded="'+open+'" onclick="selectFinding('+i+')"><span class="tile">'+icon(symbols[k],22)+'</span><span><b>'+names[k]+'</b><small>'+hint+'</small></span><span class="right">'+(done?icon('CircleCheck'):'')+icon(open?'ChevronDown':'ChevronRight')+'</span></button>'+
 (open?'<div class="details"><p>'+esc(f.explanation)+'</p>'+(evidence?'<details class="evidence"><summary>View evidence</summary>'+evidence+'</details>':btn('View checklist '+icon('ArrowRight',14),'showRule()','ghost mini'))+
 '<div class="question"><div class="spread"><b>'+icon('MessageSquareQuote',16)+' Follow-up question</b><button aria-label="Copy question" title="Copy question" class="ghost" onclick="copyQuestion('+i+')">'+icon('Copy',15)+'</button></div>'+esc(f.question)+'</div>'+btn(icon(done?'CheckCheck':'Check',16)+(done?'Reviewed':'Mark reviewed'),'toggleDone('+i+')','mini '+(done?'reviewed':''))+'</div>':'')+'</div>'
}
function toggleDone(i){const d=current.done;d.has(i)?d.delete(i):d.add(i);render()}
async function copyQuestion(i){let q=current.fs[i].question;try{await navigator.clipboard.writeText(q);notify('Question copied')}catch{show('Copy question','<textarea readonly>'+esc(q)+'</textarea>')}}
function render(){
 nav(0);const x=current
 $('app').innerHTML=hero('Proposal review','Check findings against the original proposal and your checklist.',btn(icon('Download')+'Export report','exportOptions()')+btn(icon('Plus')+'New review','edit(false)','primary'))+
 '<div class="grid">'+source()+'<article class="card"><div class="bar spread"><div class="row">'+icon('ScanEye',23)+'<h2>Findings</h2><span class="count">'+x.fs.length+'</span></div><select aria-label="Filter findings" onchange="filter=this.value;focus=current.fs.findIndex(f=>filter===\'all\'||f.category===filter);render()">'+['all',...types].map((v,i)=>'<option value="'+v+'" '+(filter===v?'selected':'')+'>'+(i?names[i-1]:'All types')+'</option>').join('')+'</select></div><div class="find">'+(x.fs.map((f,i)=>filter==='all'||filter===f.category?finding(f,i):'').join('')||'<p class="pad">No findings for this selection. Check the proposal manually.</p>')+'</div></article></div><div class="spread bottom"><span>'+icon('Info',16)+' AI can flag valid proposals. Verify each finding before acting.</span><span>'+x.done.size+' of '+x.fs.length+' reviewed &nbsp; · &nbsp; BlindSpot AI 4B</span></div>'
}
function exportOptions(){show('Export report','<p>Includes the proposal, checklist, model findings and review status.</p>'+btn('Download JSON','downloadReport(true)')+' '+btn('Download text','downloadReport(false)','primary'))}
function downloadReport(json){
 let x=current,data={title:x.title,model:'Vaishnavidm/BlindSpot-AI-4B',source:x.demo?'Saved attendance demo':x.saved?'Saved benchmark response':x.cached?'Cached live inference':'Live inference',proposal:x.text,checklist:x.check,findings:x.fs.map((f,i)=>({...f,reviewed:x.done.has(i)}))}
 let text=json?JSON.stringify(data,null,2):[data.title,data.model,data.source,'Proposal',x.text,'Checklist',x.check,...data.findings.map((f,i)=>[i+1+'. '+f.category+' '+(f.criterion_id||''),f.reviewed?'Reviewed':'Pending',f.explanation,...f.evidence,f.question].join('\n')),'Check all findings manually.'].join('\n\n')
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:json?'application/json':'text/plain'}));a.download='BlindSpot-report.'+(json?'json':'txt');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);modal.close()
}
