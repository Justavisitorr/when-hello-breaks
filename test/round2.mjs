import {fileURLToPath} from 'node:url'
const project=fileURLToPath(new URL('../',import.meta.url))
if(!process.argv.includes('--live'))process.argv.push('--mock')
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const fs=require('fs'),path=require('path'),mock=process.argv.includes('--mock')
const root=mock?path.join(project,'mock'):project
const key=mock?'mock':require('util').parseEnv(fs.readFileSync(path.join(root,'.env'),'utf8')).API_KEY?.trim()
if(!key)throw Error('Missing API_KEY')
const dir=path.resolve(root,'runs','round2-'+new Date().toISOString().replace(/[:.]/g,'-'))
fs.mkdirSync(dir,{recursive:true})
console.log(path.relative(project,dir))
const groups=['ON-1','OFF-1','ON-4','OFF-4'],rows=[]
let seq=0,halt=false
async function trial(group,block,wave){
 const on=group.startsWith('ON'),body={model:'deepseek-flash',messages:[{role:'user',content:'hello'}],thinking:{type:on?'enabled':'disabled'},max_tokens:128,stream:false}
 const start=Date.now(),r={id:++seq,group,block,wave,at:new Date(start).toISOString(),body}
 try{
 let data
 if(mock)data={choices:[{message:{content:on?'Hello! How can# can I help you today?':'Hello! How can I help you today?'},finish_reason:'stop'}],usage:{completion_tokens_details:{reasoning_tokens:on?18:0}}}
 else{
 const res=await fetch('https://api.deepseek.com/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(45000),redirect:'error'})
 r.status=res.status
 if(!res.ok)throw Error('HTTP '+res.status)
 data=await res.json()
 }
 const c=data.choices[0],answer=c.message.content||''
 Object.assign(r,{answer,valid:!!answer.trim()&&c.finish_reason==='stop',template:/^(Hello|Hi)! (👋 )?How can/.test(answer),hit:/^(Hello|Hi)! (👋 )?How can(?! )/.test(answer),reasoning:data.usage?.completion_tokens_details?.reasoning_tokens??null,response:data})
 }catch(e){r.error=r.status?'HTTP '+r.status:e.name;console.error(r.error);halt=true}
 r.ms=Date.now()-start
 fs.appendFileSync(path.join(dir,'raw.jsonl'),JSON.stringify(r)+'\n')
 rows.push(r)
}
function report(){
 const lines=['Group   N   Valid   Template   Hits/Valid   Hits/Template   Reasoning>0   Errors']
 for(const g of groups){
 const a=rows.filter(r=>r.group===g),v=a.filter(r=>r.valid),t=v.filter(r=>r.template),h=t.filter(r=>r.hit).length
 const rate=n=>n?h+'/'+n+' ('+(100*h/n).toFixed(1)+'%)':'-'
 lines.push([g,a.length,v.length,t.length,rate(v.length),rate(t.length),a.filter(r=>r.reasoning>0).length,a.filter(r=>r.error).length].join('    '))
 }
 fs.writeFileSync(path.join(dir,'summary.txt'),lines.join('\r\n'))
 console.log(lines.join('\n'))
}
async function main(){
 for(let block=1;block<=20;block++){
 const order=groups.slice()
 while(order.length){
 const g=order.splice(require('crypto').randomInt(order.length),1)[0],n=Number(g.at(-1))
 for(let wave=0;wave<4/n;wave++){
 await Promise.all(Array.from({length:n},()=>trial(g,block,wave)))
 if(halt){report();console.log('Stopped. Partial results saved.');return}
 }
 }
 console.log(rows.length+'/320')
 report()
 }
 console.log('Done',path.relative(project,dir))
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
