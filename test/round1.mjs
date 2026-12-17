import {fileURLToPath} from 'node:url'
const project=fileURLToPath(new URL('../',import.meta.url))
if(!process.argv.includes('--live'))process.argv.push('--mock')
import fs from 'node:fs'
import path from 'node:path'
import {parseEnv} from 'node:util'
const mock=process.argv.includes('--mock')
const root=mock?path.join(project,'mock'):project
const key=mock?'mock':parseEnv(fs.readFileSync(path.join(root,'.env'),'utf8')).API_KEY?.trim()
if(!key) throw Error('Missing API_KEY')
const dir=path.resolve(root,'runs',new Date().toISOString().replace(/[:.]/g,'-'))
fs.mkdirSync(dir,{recursive:true})
console.log(path.relative(project,dir))
const save=(f,v,append=false)=>fs.writeFileSync(path.join(dir,f),v.replaceAll(key.length>8?key:'\u0000','[redacted]'),{flag:append?'a':'w'})
let count=0
async function api(endpoint,body){
 if(mock){
   if(!body)return {data:[{id:'deepseek-flash'}]}
   return {model:body.model,choices:[{finish_reason:'stop',message:{content:['Hello! How can I help?','Hello! How can宝 I help?','Hello! How canbuild I help?','你好！'][count++%4]}}],usage:{completion_tokens:8}}
 }
 const r=await fetch('https://api.deepseek.com/v1/'+endpoint,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(30000),headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(!r.ok)throw Error('HTTP '+r.status+' '+(await r.text()).replaceAll(key,'[hidden]').slice(0,200))
 return r.json()
}
const models=(await api('models')).data.map(m=>m.id)
save('models.json',JSON.stringify(models))
console.log(models)
const model=['deepseek-flash','deepseek-v4.1-flash-1214'].find(m=>models.includes(m))
if(!model)throw Error('No recognized Flash model. Check models.json')
console.log('Testing',model)
const rows=[]
function report(){
 const groups=Object.groupBy(rows,r=>r.group)
 const lines=['# '+(mock?'MOCK ONLY ':'')+model,'','|组别|有效回复|含 How can|can 后紧接汉字或英文字母|该比例 95% Wilson 区间|中英混用|空回复或截断|','|---|---:|---:|---:|---:|---:|---:|']
 for(const [g,all] of Object.entries(groups)){
  const a=all.filter(r=>r.valid),n=a.length,k=a.filter(r=>r.hit).length,p=k/n,z=1.96
  const ci=n?[-1,1].map(s=>((p+z*z/(2*n)+s*z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n)))/(1+z*z/n)*100).toFixed(1)+'%').join(' – '):'—'
  lines.push('|'+[g,n,a.filter(r=>r.template).length,k,ci,a.filter(r=>r.mixed).length,all.length-n].join('|')+'|')
 }
 lines.push('','区间分母为本组有效回复数。正则命中仅供筛查，例如 How canny 也会命中。中英混用不一定是错误。原文见 raw.jsonl，候选见 review.jsonl。模型别名无法确认具体权重版本。')
 save('summary.md','\uFEFF'+lines.join('\n'))
 console.log(lines.slice(4,-2).join('\n'))
}
async function trial([group,content,temp]){
 const body={model,messages:[{role:'user',content}],max_tokens:128}
 if(temp!==undefined)body.temperature=temp
 const start=Date.now(),res=await api('chat/completions',body),c=res.choices[0],answer=c.message.content??''
 const row={group,at:new Date(start).toISOString(),ms:Date.now()-start,body,answer,valid:!!answer.trim()&&c.finish_reason==='stop',template:/\bhow\s+can/i.test(answer),hit:/\bhow\s+can[\p{Script=Han}a-z]/iu.test(answer),mixed:/[a-z]/i.test(answer)&&/\p{Script=Han}/u.test(answer)}
 save('raw.jsonl',JSON.stringify({...row,response:res})+'\n',true)
 if(row.hit||row.mixed)save('review.jsonl',JSON.stringify(row)+'\n',true)
 rows.push(row)
 if(rows.length%25===0)console.log(rows.length,'done')
}
async function batch(tasks){
 let failed
 await Promise.all([1,2,3,4].map(async()=>{while(tasks.length&&!failed){try{await trial(tasks.shift())}catch(e){failed=e}}}))
 report()
 if(failed)throw failed
}
const hello=['hello','hello']
await batch([hello])
if(!rows[0].valid)throw Error('Empty or truncated first response. Inspect raw.jsonl')
await batch(Array(99).fill(hello))
const arms=[hello,['capital','Hello'],['bang','Hello!'],['space','hello '],['hi','hi'],['zh','你好'],['math','What is 2+2?'],['avoid','hello. Greet me without using the phrase "How can".'],['can','Offer to help me plan a trip. Start with "How can".'],['may','Offer to help me plan a trip. Start with "How may".'],['english','hello. Reply only in English.']]
const tasks=[]
for(let i=0;i<25;i++){
 const block=arms.slice()
 while(block.length)tasks.push(...block.splice(Math.floor(Math.random()*block.length),1))
}
await batch(tasks)
await batch(Array(25).fill(['temp0','hello',0]))
console.log('Done',path.relative(project,dir))
