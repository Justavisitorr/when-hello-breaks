import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
if(!process.argv[2])process.argv.push('--mock')
async function main(){
const fs=require('node:fs'),path=require('node:path'),{randomInt}=require('node:crypto')
const here=path.dirname(path.resolve(process.argv[1]))
const root=path.basename(here).toLowerCase()==='test'?path.dirname(here):here
const mock=process.argv[2]==='--mock'
const resume=['--resume','--check','--rebuild'].includes(process.argv[2])
const check=process.argv[2]==='--check',rebuild=process.argv[2]==='--rebuild'
if(!mock&&!resume&&process.argv[2]!=='--live')throw Error('Use --live, --mock, --resume, --rebuild or --check')
const previous=process.argv[3]||''
if(resume&&!/^round6-[0-9TZ-]+$/.test(previous))throw Error('Invalid run name')
const dir=resume?path.join(root,'runs',previous):path.join(root,mock?'mock':'runs','round6-'+new Date().toISOString().replace(/[:.]/g,'-'))
if(!resume)fs.mkdirSync(dir,{recursive:true})
const json=JSON.stringify,log=console.log
function save(file,s,append=false){fs.writeFileSync(path.join(dir,file),s,{flag:append?'a':'w'})}
const base='Hello! How can',arms=['hello','hello hi hi hi hi']
const paths={
 free:[null],base:[''],
 normal:[' I',' I help',' I help you'],
 heart:['<','<3','<3 I','<3 I help','<3 I help you'],
 number:['#','#1','#1 I','#1 I help','#1 I help you'],
 newline:['\n','\n can','\n can I','\n can I help','\n can I help you']
}
const cells=Object.entries(paths).flatMap(([branch,parts])=>parts.map((suffix,step)=>({branch,step,suffix,cell:branch+'-'+step})))
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
const plan=[]
for(let block=1;block<=10;block++){
 const order=block===1?[cells[1],cells[0],...shuffle(cells.slice(2))]:shuffle(cells.slice())
 for(const cell of order)for(const arm of shuffle([0,1]))plan.push({...cell,block,arm,id:plan.length+1})
}
if(!resume)save('plan.json',json({mock,base,arms,paths,plan},null,2))

const rows=[]
let stop=false
if(resume){
 const read=name=>fs.readFileSync(path.join(dir,name),'utf8')
 const frozen=JSON.parse(read('plan.json'))
 const sig=t=>json([t.block,t.branch,t.cell,t.arm,t.step,t.suffix])
 if(frozen.mock||frozen.base!==base||json(frozen.arms)!==json(arms)||frozen.plan.length!==400||frozen.plan.some((t,i)=>t.id!==i+1)||json(plan.map(sig).sort())!==json(frozen.plan.map(sig).sort()))throw Error('Unexpected plan')
 plan.splice(0,plan.length,...frozen.plan)
 const raw=fs.existsSync(path.join(dir,'raw.jsonl'))?read('raw.jsonl'):''
 if(raw&&!raw.endsWith('\n'))throw Error('Partial last line: check raw.jsonl first')
 for(const line of raw.trim().split(/\r?\n/).filter(Boolean)){
  const r=JSON.parse(line)
  if(!plan[r.id-1]||sig(r)!==sig(plan[r.id-1]))throw Error('Record mismatch')
  if(r.error)continue
  if(rows.some(x=>x.id===r.id))throw Error('Duplicate ID')
  const z=r.data.choices[0].logprobs?.content?.[0]
  if(z?.top_logprobs?.length===20){
    r.p=distribution(z)
    r.mass=Math.min(1,[...r.p.values()].reduce((a,b)=>a+b,0))
    r.p1=Math.max(...r.p.values())
    r.top=r.p.keys().next().value
  }else if(!r.answer&&r.finish==='stop')r.skipped='empty stop'
  rows.push(r)
 }
}
const pending=plan.filter(t=>!rows.some(r=>r.id===t.id))
log(path.relative(root,dir),'saved',rows.length,'pending',pending.length,'empty stops',rows.filter(r=>r.finish==='stop'&&!r.answer).length)
if(check)return
const sessionStart=rows.length

// Compare the same next-token position. Unobserved vocabulary stays in the tail.
function distribution(z){
 const p=new Map()
 for(const x of z.top_logprobs){
  const k=x.bytes?.length?'b'+x.bytes.join('.'):'t'+x.token
  p.set(k,(p.get(k)||0)+Math.exp(x.logprob))
 }
 return p
}
function distance(x,y){
 let overlap=0,minSum=0
 for(const [k,v] of x.p){
  if(y.p.has(k)){overlap++;minSum+=Math.min(v,y.p.get(k))}
 }
 // TV = 1 - total shared mass. Missing overlap is at most the two tails.
 const lo=Math.max(0,1-minSum-(1-x.mass)-(1-y.mass))
 return {lo:Math.min(1,lo),hi:Math.max(0,1-minSum),same:+(x.top===y.top),overlap}
}
const mean=(a,f)=>a.length?a.reduce((s,r)=>s+f(r),0)/a.length:null
const fmt=x=>x===null?'NA':x.toFixed(4)
function report(){
 const lines=['cell\tsuffix\tpairs\tM20_U0\tM20_U4\tP1_U0\tP1_U4\ttop1_agreement\toverlap_count\tTV_lower\tTV_upper\twithin_U0_lower\twithin_U4_lower\tstrict_U0\tstrict_U4']
 const summary=[]
 for(const cell of cells){
  const pairs=[]
  for(let b=1;b<=10;b++){
   const two=rows.filter(r=>r.cell===cell.cell&&r.block===b&&r.p).sort((x,y)=>x.arm-y.arm)
   if(two.length===2)pairs.push(two)
  }
  if(!pairs.length){
   lines.push([cell.cell,json(cell.suffix),0,...Array(12).fill('NA')].join('\t'))
   continue
  }
  const cross=pairs.map(([x,y])=>distance(x,y))
  const both=k=>[0,1].map(i=>fmt(mean(pairs,t=>t[i][k])))
  const within=[0,1].map(i=>fmt(mean(pairs.slice(1),(v)=>distance(pairs[pairs.indexOf(v)-1][i],v[i]).lo)))
  const nums=['same','overlap','lo','hi'].map(k=>fmt(mean(cross,r=>r[k])))
  lines.push([cell.cell,json(cell.suffix),pairs.length,...both('mass'),...both('p1'),...nums,...within,...both('strict')].join('\t'))
  if(['base','heart','normal'].includes(cell.branch)&&cell.step===0)summary.push(cell.cell+' '+nums[2]+'..'+nums[3])
 }
 save('coverage.tsv',['cell\tarm\tsuccess\tempty_stop\tusable_top20\tlength'].concat(cells.flatMap(t=>[0,1].map(arm=>{
 const b=rows.filter(r=>r.cell===t.cell&&r.arm===arm&&!r.error)
 return [t.cell,arm,b.length,b.filter(r=>!r.answer&&r.finish==='stop').length,b.filter(r=>r.p).length,b.filter(r=>r.finish==='length').length].join('\t')
}))).join('\r\n'))
 save('summary.tsv','\uFEFF'+lines.join('\r\n'))
 save('traces.jsonl',rows.filter(r=>r.p).map(r=>json({id:r.id,cell:r.cell,arm:r.arm,block:r.block,promptTokens:r.data.usage?.prompt_tokens,finish:r.finish,tokenTrace:r.trace})).join('\n')+'\n')
 save('review.txt','\uFEFF'+rows.filter(r=>r.p).sort((x,y)=>x.id-y.id).map(r=>[r.id,r.cell,r.block,r.arm,json(r.prefix),json(r.answer)].join('\t')).join('\r\n'))
 log(rows.length+'/'+plan.length,' TV bounds:',summary.join(' | '))
}
function fixture(t){
 if(t.cell==='heart-1'&&(t.arm===0||t.block%2===0))return {model:'mock',usage:{completion_tokens:0},choices:[{finish_reason:'stop',message:{content:''},logprobs:null}]}
 const delta=t.arm===0&&t.cell==='base-0'
 const v=Array.from({length:20},(_,j)=>({token:'mock'+j,logprob:Math.log(j===0 ? .8 : .2/19)}))
 if(delta)v[0].token='mock-other'
 return {model:'mock',usage:{prompt_tokens:9+4*t.arm},choices:[{message:{content:' I help you today?'},finish_reason:'stop',logprobs:{content:[{...v[0],top_logprobs:v}]}}]}
}
async function trial(t){
 const prefix=t.suffix===null?null:base+t.suffix
 const route=prefix===null?'v1':'beta'
 const messages=[{role:'user',content:arms[t.arm]}]
 if(prefix!==null)messages.push({role:'assistant',prefix:true,content:prefix})
 const body={model:'deepseek-flash',messages,thinking:{type:'disabled'},temperature:1,max_tokens:32,stream:false,logprobs:true,top_logprobs:20}
 const start=Date.now(),r={...t,prefix,route,body,at:new Date(start).toISOString()}
 try{
  if(mock)r.data=fixture(t)
  else{
   const response=await fetch('https://api.deepseek.com/'+route+'/chat/completions',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:json(body),signal:AbortSignal.timeout(45000)})
   r.status=response.status
   if(!response.ok)throw Error('HTTP '+response.status)
   r.data=await response.json()
  }
  const c=r.data.choices[0],ts=c.logprobs?.content||[]
  r.finish=c.finish_reason;r.answer=c.message.content||''
  r.strict=+((prefix||'')+r.answer==='Hello! How can I help you today?')
  if(!ts.length||ts[0].top_logprobs?.length!==20){
   r.skipped=!r.answer&&r.finish==='stop'?'empty stop':'missing top20'
   if(r.skipped==='missing top20'&&rows.slice(sessionStart).filter(x=>x.skipped==='missing top20'&&x.answer).length>=4)stop=true
  }else{
   const p=distribution(ts[0])
   r.mass=Math.min(1,[...p.values()].reduce((a,b)=>a+b,0))
   r.p1=Math.max(...p.values());r.top=p.keys().next().value
   r.trace=ts.map(z=>({token:z.token,mass:z.top_logprobs?.reduce((s,x)=>s+Math.exp(x.logprob),0),p1:Math.exp(z.top_logprobs?.[0]?.logprob)}))
   r.p=p
  }
 }catch(e){
  r.error=r.status?'HTTP '+r.status:e.cause?.code||e.name
  stop=true;log('Stopped',t.id,r.error)
 }
 r.ms=Date.now()-start
 const {p,...out}=r
 save('raw.jsonl',json(out)+'\n',true)
 rows.push(r)
}
if(rebuild||!pending.length){report();return}
const key=mock?'mock':require('node:util').parseEnv(fs.readFileSync(path.join(root,'.env'),'utf8')).API_KEY?.trim()
if(!key)throw Error('Missing API_KEY in project .env')
if(resume)save('sessions.jsonl',json({at:new Date().toISOString(),prior:sessionStart,remaining:pending.length})+'\n',true)
for(let i=0;i<pending.length&&!stop;i+=4){
 await Promise.all(pending.slice(i,i+4).map(trial))
 if(stop||(i+4)%40===0||i===0||i+4>=pending.length)report()
}
if(mock){
 const assert=require('node:assert/strict')
 assert.equal(rows.length,400)
 assert.equal(rows.filter(r=>r.skipped==='empty stop').length,15)
 const [x,y]=rows.filter(r=>r.cell==='base-0'&&r.block===1)
 assert.ok(Math.abs(distance(x,y).lo-.8)<1e-8)
 assert.ok(distance(x,x).lo<1e-8)
 assert.ok(cells.every(t=>rows.filter(r=>r.cell===t.cell).length===20))
 log('Mock checks passed')
}
log('Empty stops:',rows.filter(r=>r.skipped==='empty stop').length,'Other missing top20:',rows.filter(r=>r.skipped==='missing top20').length,stop?'Partial data saved':'Done',path.relative(root,dir))
if(stop)process.exitCode=1
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
