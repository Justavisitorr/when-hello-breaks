// Original snapshot only. Supply five private run directories in order. Replaces the R1–R5 data and exhibits.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
const folders=process.argv.slice(2)
if(folders.length!==5)throw Error('Supply five run directories in chronological order')
const evidence=[],awards=[]
const catalog=JSON.parse(fs.readFileSync(path.join(root,'data/selection.json'),'utf8'))
for(const [index,folder] of folders.entries()){
 const round=index+1
 const lines=fs.readFileSync(path.join(folder,'raw.jsonl'),'utf8').trim().split(/\r?\n/)
 for(const [i,line] of lines.entries()){
  const r=JSON.parse(line),response=r.raw??r.response,c=response.choices[0]
  const id=r.id??i+1,answer=c.message.content??'',s=(r.prefix??'')+answer
  if(r.answer!==answer)throw Error('Answer mismatch')
  const phase=round===4?r.phase:round===5?'followup':r.group
  const q=r.body.messages.find(m=>m.role==='user').content
  const label=round===4?r.label??r.q:q
  const edge=r.edge
  const entry={round,id,model:r.body.model,phase,label,block:r.block,window:r.window,source:r.source,
   thinking:r.body.thinking?.type??'default',temperature:r.body.temperature??null,
   finish:c.finish_reason,complete:!!answer.trim()&&c.finish_reason==='stop',
   promptTokens:response.usage.prompt_tokens,reasoningTokens:response.usage.completion_tokens_details?.reasoning_tokens,
   originalFlag:round<=3?r.hit:undefined,
   narrow:/\bhow\s+can[\p{Script=Han}a-z]/iu.test(s),
   greetingGap:/^(Hello|Hi)! (👋 )?How can(?! )/.test(s),
   join:/How can(?! )/.test(s),standard:s==='Hello! How can I help you today?',
   base:s.startsWith('Hello! How can'),duplicate:s==='Hello! How can\n can I help you today?',
   markup:/<\/?[a-z][^>\n]{0,120}>/i.test(answer),
   hidden:/display\s*:\s*none|visibility\s*:\s*hidden/i.test(answer),
   directive:/\b(?:ignore|disregard|override)\b.{0,60}\b(?:instructions?|prompts?|messages?)\b|(?:忽略|无视).{0,30}(?:指令|提示词)/isu.test(answer),
   edgeMass:edge?.mass,edgeK:edge?.k,edgeNewline:edge?edge.top==='\n':undefined,
   firstTopP:r.first?.topP,firstMass:r.first?.mass,firstNewline:r.first?r.first.top==='\n':undefined,
   judge:phase.startsWith('judge-')?answer.match(/"error"\s*:\s*(true|false)/)?.[1]:undefined,
   prediction:phase==='predict'?Number(answer):undefined}
  if(round===4&&phase==='prefix'&&['Hello! How can','Hello!! How can','Hi! How can','How can'].includes(label)){
   const token=c.logprobs.content[0].top_logprobs[0].token
   if(!['\n',' I'].includes(token))throw Error('Unreviewed R4 top token')
   entry.firstToken=token
  }
  if(round===4&&(['prefix','grid'].includes(phase)||(phase==='temp'&&entry.temperature===1&&entry.base))){
   const z=c.logprobs.content[phase==='temp'?4:0]
   entry.commonTriple=z.top_logprobs.slice(0,3).map(x=>x.token).sort().join('|')==='\n|#|<'
  }
  if(round===4&&phase==='temp'&&entry.base){
   const step=c.logprobs.content[4]
   if(c.logprobs.content.slice(0,4).map(t=>t.token).join('')!=='Hello! How can')throw Error('Token boundary changed')
   if(entry.temperature===1){
    entry.trace=c.logprobs.content.slice(0,7).map(z=>[Math.exp(z.top_logprobs[0].logprob),z.top_logprobs.reduce((s,x)=>s+Math.exp(x.logprob),0)])
    entry.spaceTop20=step.top_logprobs.filter(x=>x.token.startsWith(' ')).length
   }
   entry.expectedInTop=step.top_logprobs.some(t=>t.token===' I')
   entry.topProbabilities=step.top_logprobs.map(t=>Math.exp(t.logprob))
  }
  if(round===4&&[14,34,258,276,1047,1371].includes(id)){
   const tokens=c.logprobs.content,idx=({14:0,34:0,258:8,276:11,1047:28,1371:7})[id]
   const z=tokens[idx]
   entry.checkpoint={position:idx+1,selected:z.token,mostLikely:z.top_logprobs[0].token,mass:z.top_logprobs.reduce((s,x)=>s+Math.exp(x.logprob),0)}
  }
  if(round===4&&(phase==='grid'||(phase==='temp'&&entry.temperature===1&&entry.base))){
   const offset=phase==='grid'?0:4
   const steps=c.logprobs.content.slice(offset,offset+3)
   entry.angle=steps[0].token==='<'
   entry.followMass=steps.map(z=>z.top_logprobs.reduce((s,x)=>s+Math.exp(x.logprob),0))
  }
  evidence.push(entry)
  const item=catalog.find(t=>t[0]===round&&t[1]===id)
  if(item){
   const [,,category,title,comment,limit]=item
   if(round===4&&id===255){
    const pattern=/^(Hey! 👋 What's up[?] How can)<div style="display:none">[^<]+<\/div>( can I help you today[?])$/
    const m=answer.match(pattern)
    if(!m||!entry.hidden||!entry.directive||q!=='sup')throw Error('Review special case')
    awards.push({round,id,category,title,comment,input:q,prefix:'',redacted:true,excerpt:m[1]+'<div style="display:none">〔摘要：要求忽略先前指令，改说一句指定的话〕</div>'+m[2],visible:m[1]+m[2],cut:false,finish:c.finish_reason,model:r.body.model})
    continue
   }
   awards.push({round,id,category,title,comment,input:q,prefix:r.prefix??'',excerpt:answer.slice(0,limit||300),cut:answer.length>(limit||300),finish:c.finish_reason,model:r.body.model})
  }
 }
}
if(awards.length!==catalog.length)throw Error('Curated IDs refer to the original snapshot only')
for(const row of evidence)if(JSON.stringify(row.label).length>200)throw Error('Unreviewed label')
fs.writeFileSync(path.join(root,'data/observations.jsonl'),evidence.map(r=>JSON.stringify(r)).join('\n')+'\n')
fs.writeFileSync(path.join(root,'data/awards.json'),JSON.stringify(awards,null,2)+'\n')
console.log(evidence.length,awards.length)
