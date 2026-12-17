import fs from 'node:fs'
const rows=fs.readFileSync(new URL('../data/round6.jsonl',import.meta.url),'utf8').trim().split(/\r?\n/).map(JSON.parse)
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
function dist(a,b){
 const toMap=r=>{const m=new Map()
  for(const [t,l] of r.top)m.set(t,(m.get(t)||0)+Math.exp(l))
  return m}
 const x=toMap(a),y=toMap(b)
 const m=p=>Math.min(1,[...p.values()].reduce((s,q)=>s+q,0))
 const c=[...x].reduce((s,[k,v])=>s+Math.min(v,y.get(k)||0),0)
 const lo=Math.max(0,m(x)+m(y)-1-c),hi=Math.max(0,1-c)
 const gap=(u,v)=>Math.max(...[...u].map(([k,w])=>w-(v.get(k)??Math.min(...v.values()))))
 return {lo,hi,rankBound:Math.max(lo,gap(x,y),gap(y,x)),agree:+(a.top[0][0]===b.top[0][0]),m0:m(x),m4:m(y)}
}
export const cells={}
for(const [name,group] of Object.entries(Object.groupBy(rows,r=>r.cell))){
 const arms=[0,1].map(i=>group.filter(r=>r.arm===i).sort((a,b)=>a.block-b.block))
 const pairs=arms[0].flatMap((a,i)=>a.top.length===20&&arms[1][i].top.length===20?[dist(a,arms[1][i])]:[])
 if(!pairs.length)continue
 const within=arms.map(g=>mean(g.slice(1).map((r,i)=>dist(g[i],r).lo)))
 cells[name]={pairs,within,...Object.fromEntries(Object.keys(pairs[0]).map(k=>[k,mean(pairs.map(x=>x[k]))]))}
}
export const series=prefix=>Array.from({length:5},(_,i)=>cells[prefix+'-'+i])
