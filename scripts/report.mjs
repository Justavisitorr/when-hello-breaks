import fs from 'node:fs'
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8')
const rows=read('../data/observations.jsonl').trim().split('\n').map(JSON.parse)
 .filter(r=>r.round===5||['grid','temp'].includes(r.phase))
 .map(({round,phase,model,label,temperature,firstMass,base,join,edgeMass,duplicate,trace})=>({round,phase,model,label,temperature,firstMass,base,join,edgeMass,duplicate,trace}))
import {figure} from './figure.mjs'
import {cells} from './tv.mjs'
const labels={'normal-0':'标准 I','newline-0':'换行','newline-1':'换行 + can','number-0':'#','number-1':'#1','number-2':'#1 I','number-3':'#1 I help','number-4':'#1 I help you'}
const fmt=n=>n.toFixed(4)
const table=Object.entries(labels).map(([key,label])=>{
 const c=cells[key]
 const values=[label,Math.round(c.agree*10)+'/10',fmt(c.lo)+' – '+fmt(c.hi),...c.within.map(fmt)]
 return '<tr>'+values.map(v=>'<td>'+v+'</td>').join('')+'</tr>'
}).join('')
const html=read('report.template.html').replace('__TVFIG__',()=>figure).replace('__TVTABLE__',()=>table)
 .replace('__ROWS__',()=>JSON.stringify(rows).replaceAll('<','\\u003c'))
fs.writeFileSync(new URL('../docs/tv.svg',import.meta.url),figure+'\n')
fs.writeFileSync(new URL('../docs/report.html',import.meta.url),html)
