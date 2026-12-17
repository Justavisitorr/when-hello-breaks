// Verify the published snapshot, or export from the private R6 log with --export FILE.
import fs from 'node:fs'
import assert from 'node:assert/strict'
const file=new URL('../data/round6.jsonl',import.meta.url)
if(process.argv[2]==='--export'){
 const dict=new Map()
 const data=fs.readFileSync(process.argv[3],'utf8').trim().split(/\r?\n/).map(JSON.parse).filter(r=>!r.error).map(r=>{
  const c=r.data.choices[0],z=c.logprobs?.content?.[0]
  const top=z?.top_logprobs?.map(x=>{
   const k=r.cell+'|'+(x.bytes?.length?'b'+x.bytes.join('.'):'t'+x.token)
   if(!dict.has(k))dict.set(k,dict.size)
   return [dict.get(k),x.logprob]
  })??[]
  const row={id:r.id,block:r.block,cell:r.cell,arm:r.arm,finish:c.finish_reason,empty:!c.message.content,promptTokens:r.data.usage.prompt_tokens,top}
  if(['base-0','number-0','newline-0'].includes(r.cell)){
   const token=z.top_logprobs[0].token
   if(!['\n',' I',' can'].includes(token))throw Error('Unreviewed R6 top token')
   row.firstToken=token
  }
  return row
 })
 assert.equal(data.length,400)
 fs.writeFileSync(file,data.map(r=>JSON.stringify(r)).join('\n')+'\n')
}
const rows=fs.readFileSync(file,'utf8').trim().split('\n').map(JSON.parse)
assert.equal(rows.length,400)
assert.equal(new Set(rows.map(r=>r.id)).size,400)
assert.equal(new Set(rows.map(r=>[r.block,r.cell,r.arm].join('/'))).size,400)
assert.equal(rows.filter(r=>r.firstToken!==undefined).length,60)
for(const r of rows.filter(r=>['base-0','number-0','newline-0'].includes(r.cell))){
 assert.equal(r.firstToken,r.arm===1?' I':r.cell==='base-0'?'\n':' can')
}
assert.equal(rows.filter(r=>r.finish==='length'&&r.top.length===20).length,14)
assert.equal(rows.filter(r=>r.top.length===20).length,385)
const means=v=>v.reduce((s,x)=>s+x,0)/v.length
const summary={}
for(const [cell,group] of Object.entries(Object.groupBy(rows,r=>r.cell))){
 const pairs=[]
 const stops=[0,1].map(arm=>group.filter(r=>r.arm===arm&&r.empty&&r.finish==='stop').length)
 for(let b=1;b<=10;b++){
  const arms=group.filter(r=>r.block===b).sort((x,y)=>x.arm-y.arm)
  assert.deepEqual(arms.map(r=>r.arm),[0,1])
  if(arms.some(r=>r.top.length!==20))continue
  const [x,y]=arms.map(r=>{
   const m=new Map()
   for(const [id,l] of r.top)m.set(id,(m.get(id)||0)+Math.exp(l))
   return m
  })
  const mass=m=>Math.min(1,[...m.values()].reduce((s,v)=>s+v,0))
  const shared=[...x].reduce((s,[k,v])=>s+Math.min(v,y.get(k)||0),0)
  pairs.push([Math.max(0,mass(x)+mass(y)-1-shared),Math.max(0,1-shared)])
 }
 summary[cell]=pairs.length?[0,1].map(j=>means(pairs.map(t=>t[j])).toFixed(4)):['NA','NA']
 console.log(cell,pairs.length,stops.join('/'),summary[cell].join('..'))
 assert.deepEqual(stops,cell==='heart-1'?[10,5]:[0,0])
 assert.equal(pairs.length,cell==='heart-1'?0:10)
}
assert.equal(Object.keys(summary).length,20)
assert.deepEqual(summary['newline-0'],['0.9833','0.9835'])
assert.deepEqual(summary['newline-1'],['0.0020','0.0021'])
assert.deepEqual(summary['number-1'],['0.2657','0.2839'])
assert.deepEqual([0,1,2,3,4].map(j=>summary['number-'+j][0]),['0.9833','0.2657','0.0775','0.0097','0.0049'])
const {series,cells}=await import('./tv.mjs')
const numbers=series('number')
const separated=numbers.slice(1).map((s,i)=>s.pairs.filter((p,j)=>p.hi<numbers[i].pairs[j].lo).length)
assert.deepEqual(separated,[10,10,10,7])
assert.equal(cells['base-0'].rankBound.toFixed(5),'0.99398')
assert.equal(cells['number-1'].agree,1)
assert.equal(cells['newline-0'].agree,0)
for(const k of ['m0','m4'])assert.equal(cells['newline-0'][k].toFixed(4),'0.9999')
assert.equal(rows.filter(r=>!r.empty&&r.finish==='stop').length,371)
assert.ok(rows.every(r=>new Set(r.top.map(x=>x[0])).size===r.top.length))
assert.ok(rows.every(r=>r.top.every((x,i)=>!i||r.top[i-1][1]>=x[1])))
console.log('Strictly separated blocks',separated)
console.log('PASS / R6: 400 records, 190 complete pairs')
