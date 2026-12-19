const fs=require('fs'),assert=require('assert')
const ui={},el=()=>({innerHTML:'',close(){},showModal(){},scrollIntoView(){},click(){},style:{}})
global.window={};global.location={protocol:'file:'};global.document={getElementById:k=>ui[k]??=el(),createElement:el}
const code=fs.readFileSync('BlindSpot.html','utf8').split('<script>')[1].split('</script>')[0]
new Function(code+`
if(!document.getElementById('app').innerHTML.includes('Smart Campus Attendance System'))throw Error(document.getElementById('app').textContent)
for(let i=0;i<10;i++){
 loadCase(i);if(!current.text||!current.check)throw Error('case '+i)
 for(let j=0;j<current.fs.length;j++){jump(j);toggleDone(j)}
 tab=1;render();downloadReport(true);downloadReport(false)
}
bench();edit(false);historyView();console.log('Passed ten examples and navigation')
`)()
global.document.querySelector=()=>null
new Function(code+`
let hits=0
for(let i=0;i<10;i++){
 loadCase(i)
 current.fs.forEach((f,j)=>{
 if(f.category!=='missing_information')return
 focus=-1;tab=0;selectFinding(j)
 if(!document.getElementById("app").innerHTML.includes('gapbox')||!document.getElementById("app").innerHTML.includes('Missing information · '+f.criterion_id))throw Error('missing banner')
 const q=gapContext(f,criteriaFor(current).find(c=>c.id===f.criterion_id).label)
 console.log(i+1,f.criterion_id,q?current.text.slice(q.a,q.b).slice(0,45):'rule only')
 showRule()
 if(!document.getElementById("app").innerHTML.includes('gaprule c1 hit'))throw Error('no rule')
 hits++
 })
}
if(hits!==17)throw Error(hits)
`)()

global.document.querySelectorAll=()=>[]
new Function(code+`
;(async()=>{
 loadCase(0);let runs=0
 liveReview=async()=>{runs++;return {findings:examples[0].fs,seconds:12}}
 draft={text:'Test A',check:'R1: Review',title:'Demo'}
 await analyze();if(current.cached ||runs!==1)throw Error('first run')
 edit(true);await analyze();if(!current.cached||runs!==1)throw Error('repeat')
 edit(true);draft.check='R1: Different';await analyze();if(current.cached||runs!==2)throw Error('check change')
 edit(true);draft.text='Test B';await analyze();if(current.cached||runs!==3)throw Error('text change')
 console.log('Repeat review bypassed inference; both changes triggered inference.')
})()
`)()
