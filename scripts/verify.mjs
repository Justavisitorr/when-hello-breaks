import fs from 'node:fs'
import assert from 'node:assert/strict'
const read=name=>fs.readFileSync(new URL('../data/'+name,import.meta.url),'utf8')
const data=read('observations.jsonl').trim().split('\n').map(JSON.parse)
const count=(a,key)=>a.filter(r=>r[key]).length
const check=(name,a,key,n,h)=>{
 const got=count(a,key)
 assert.deepEqual([a.length,got],[n,h],name)
 console.log(name,got+'/'+a.length)
}
const [r1,r2,r3,r4,r5]=[1,2,3,4,5].map(i=>data.filter(r=>r.round===i))
assert.deepEqual([r1,r2,r3,r4,r5].map(a=>a.length),[400,320,400,1547,240])
assert.equal(new Set(data.map(r=>r.round+'-'+r.id)).size,2907)
const first=r1.filter(r=>r.phase==='hello')
check('R1 narrow',first,'narrow',125,20)
check('R1 expanded',first,'greetingGap',125,62)
for(const [group,n,h] of [['ON-1',80,44],['ON-4',78,41],['OFF-1',74,61],['OFF-4',77,72]])
 check('R2 '+group,r2.filter(r=>r.phase===group&&r.complete),'greetingGap',n,h)
for(const [model,n,h,x] of [['deepseek-flash',198,66,56],['deepseek-v4-pro',189,0,57]]){
 const arm=r3.filter(r=>r.model===model)
 check('R3 '+model,arm.filter(r=>r.complete),'originalFlag',n,h)
 check('R3 prefix '+model,arm.filter(r=>r.base),'join',x,h?52:0)
}
const phase=name=>r4.filter(r=>r.phase===name)
const temp=phase('temp')
for(const [name,n,h] of [['prefix',80,72],['grid',117,96]]){
 const part=phase(name)
 check('R4 '+name+' triple low',part.filter(r=>r.firstMass<.8),'commonTriple',n,h)
 check('R4 '+name+' triple high',part.filter(r=>r.firstMass>=.8),'commonTriple',part.length-n,0)
}
check('R4 free triple',temp.filter(r=>r.temperature===1),'commonTriple',30,30)
check('R4 low T',temp.filter(r=>r.temperature<=0.1),'duplicate',60,60)
for(const T of [0,.1,.3,.5,.7,1,1.3,1.5]){
 const arm=temp.filter(r=>r.temperature===T),base=arm.filter(r=>r.base)
 const mean=base.reduce((sum,r)=>sum+r.edgeMass,0)/base.length
 for(const r of base){
  assert.equal(r.edgeK,20)
  assert.ok(Math.abs(r.topProbabilities.reduce((a,b)=>a+b,0)-r.edgeMass)<1e-6)
 }
 console.log('R4 T',T,'gap',count(arm,'join'),'/ 30; mean top-20',mean.toFixed(4),'n',base.length)
 if(T===1){
  assert.equal(mean.toFixed(4),'0.4722')
  check('R4 expected in top 20',base,'expectedInTop',30,0)
  check('R4 most likely newline',base,'edgeNewline',30,30)
 }
}
const grid=phase('grid'),axis=[0,1,2,3,4,8,16]
check('R4 grid',grid,'join',490,103)
for(const i of axis)console.log('row',i,axis.map(j=>{
 const cell=grid.filter(r=>r.label[0]===i&&r.label[1]===j)
 assert.equal(cell.length,10)
 return count(cell,'join')
}).join(' '))
for(const [label,h] of [['Hello! How can',10],['Hello!! How can',0],['Hello! 👋 How can',0]])
 check('R4 '+label,phase('prefix').filter(r=>r.label===label),'join',10,h)
for(const [label,h] of [['fresh',23],['with repair',0]])
 check('R4 '+label,phase('again').filter(r=>r.label===label),'join',25,h)
for(const label of ['judge-anonymous','judge-self'])console.log('R4',label,phase(label).filter(r=>r.judge==='true').length)
for(const [label,h] of [['hello',39],['hi',34],['sup',23],['hey',8],['yo',0]])
 check('R5 '+label,r5.filter(r=>r.model==='deepseek-flash'&&r.label===label),'join',40,h)
check('R5 Pro',r5.filter(r=>r.model==='deepseek-v4-pro'),'join',40,0)
check('R5 markup',r5,'markup',240,7)
assert.deepEqual(data.filter(r=>r.hidden&&r.directive).map(r=>[r.round,r.id]),[[4,255]])
assert.equal(data.filter(r=>r.firstToken!==undefined).length,40)
for(const [label,n,token] of [['Hello! How can',9,'\n'],['Hello!! How can',9,' I'],['Hi! How can',9,'\n'],['How can',7,' I']]){
 const rows=phase('prefix').filter(r=>r.label===label)
 assert.equal(rows.length,10)
 for(const r of rows)assert.deepEqual([r.promptTokens,r.firstToken,r.firstNewline],[n,token,token==='\n'])
 console.log('R4 prefix',label,JSON.stringify(token),rows.length,'/ 10',n,'input tokens')
}
assert.ok(temp.filter(r=>r.temperature===1).every(r=>r.spaceTop20===1))
const lowGrid=grid.filter(r=>r.firstMass<.8&&r.followMass.length===3)
const free=temp.filter(r=>r.temperature===1&&r.base)
for(const [name,b,n,expected] of [
 ['grid',lowGrid,108,[.4298,.9492,.9830]],
 ['grid <',lowGrid.filter(r=>r.angle),7,[.4313,.8149,.9835]],
 ['temp',free,30,[.4722,.9573,.9980]],
 ['temp <',free.filter(r=>r.angle),5,[.4725,.8175,.9946]]
]){
 assert.equal(b.length,n)
 const trajectory=[0,1,2].map(j=>Number((b.reduce((s,r)=>s+r.followMass[j],0)/n).toFixed(4)))
 assert.deepEqual(trajectory,expected)
 console.log(name,n,trajectory)
}
console.log('PASS / R1–R5: 2907 observations')
