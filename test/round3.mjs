import {fileURLToPath} from 'node:url'
const project=fileURLToPath(new URL('../',import.meta.url))
if(!process.argv.includes('--live'))process.argv.push('--mock')
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const fs=require('fs'),path=require('path'),mock=process.argv.includes('--mock')
const root=mock?path.join(project,'mock'):project
const key=mock?'mock':require('util').parseEnv(fs.readFileSync(path.join(root,'.env'),'utf8')).API_KEY?.trim()
if(!key)throw Error('Missing API_KEY')
const dir=path.resolve(root,'runs','round3-'+new Date().toISOString().replace(/[:.]/g,'-'))
fs.mkdirSync(dir,{recursive:true})
console.log(path.relative(project,dir))
const prompts=['hello','Hello','HELLO','hello!','Hello!','hello.','hello?','hello ','hello\n','hi','Hi','hi!','hey','yo','sup','hola','bonjour','你好','嗨','在吗','早','嗯','👋','🙂','a','I','1','0','?','.','...','!','test','ping','ok','thanks','bye','help','2+2','???']
const groups=['deepseek-flash','deepseek-v4-pro'],rows=[],rounds=5
let seq=0,halt=false
async function trial(group,block,wave,prompt){
 const body={model:group,messages:[{role:'user',content:prompt}],thinking:{type:'disabled'},max_tokens:128,stream:false}
 const start=Date.now(),r={id:++seq,prompt,group,block,wave,at:new Date(start).toISOString(),body}
 try{
 let data
 if(mock)data={choices:[{message:{content:group===groups[0]?'Hello! How can# can I help you today?':'Hello! How can I help you today?'},finish_reason:'stop'}],usage:{completion_tokens_details:{reasoning_tokens:0}}}
 else{
 const res=await fetch('https://api.deepseek.com/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(45000),redirect:'error'})
 r.status=res.status
 if(!res.ok)throw Error('HTTP '+res.status)
 data=await res.json()
 }
 const c=data.choices[0],answer=c.message.content||''
 const flags=[]
 if(/\bhow can(?! )/i.test(answer))flags.push('can-join')
 if(/\b(can|I|help|you|the|to|how)\s+\1\b/i.test(answer))flags.push('repeat')
 if(/<\||<ds_|<\/?(?:assistant|answer|completion)>|#include|import numpy|## /i.test(answer))flags.push('markup')
 if(/[a-z]\p{Script=Han}|\p{Script=Han}[a-z]/iu.test(answer))flags.push('mixed')
 Object.assign(r,{answer,flags,valid:!!answer.trim()&&c.finish_reason==='stop',hit:flags.length>0,reasoning:data.usage?.completion_tokens_details?.reasoning_tokens??null,response:data})
 }catch(e){r.error=r.status?'HTTP '+r.status:e.name;console.error(r.error);halt=true}
 r.ms=Date.now()-start
 fs.appendFileSync(path.join(dir,'raw.jsonl'),JSON.stringify(r)+'\n')
 rows.push(r)
}
function report(){
 const lines=['Input\tModel\tRequests\tComplete\tFlagged_in_complete\tLength\tReasoning_positive\tErrors']
 for(const q of prompts)for(const g of groups){
 const a=rows.filter(r=>r.group===g&&r.prompt===q),v=a.filter(r=>r.valid)
 lines.push([JSON.stringify(q),g,a.length,v.length,v.filter(r=>r.hit).length,a.filter(r=>r.response?.choices[0].finish_reason==='length').length,a.filter(r=>r.reasoning>0).length,a.filter(r=>r.error).length].join('\t'))
 }
 fs.writeFileSync(path.join(dir,'summary.tsv'),'\uFEFF'+lines.join('\r\n'))
 fs.writeFileSync(path.join(dir,'review.txt'),'\uFEFF'+rows.slice().sort((a,b)=>prompts.indexOf(a.prompt)-prompts.indexOf(b.prompt)||a.block-b.block).map(r=>[JSON.stringify(r.prompt),r.block,r.group,r.flags?.join(','),r.response?.choices[0].finish_reason,JSON.stringify(r.answer??r.error)].join('\t')).join('\r\n'))
 console.log(rows.length+'/'+(prompts.length*2*rounds),groups.map(g=>{let v=rows.filter(r=>r.valid&&r.group===g);return g+' flagged/complete '+v.filter(r=>r.hit).length+'/'+v.length}).join(' | '))
}
async function main(){
 for(let block=1;block<=rounds;block++){
 const order=prompts.slice()
 for(let i=order.length-1;i>0;i--){const j=require('crypto').randomInt(i+1);[order[i],order[j]]=[order[j],order[i]]}
 if(block===1){order.splice(order.indexOf('hello'),1);order.unshift('hello')}
 for(let i=0;i<order.length;i+=2){
 await Promise.all(order.slice(i,i+2).flatMap(q=>groups.map(g=>trial(g,block,i/2,q))))
 if(halt||rows.length%20===0)report()
 if(halt){console.log('Stopped. Partial results saved.');return}
 }
 }
 console.log('Done',path.relative(project,dir))
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
