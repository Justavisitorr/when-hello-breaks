import fs from 'node:fs'
import assert from 'node:assert/strict'
import './verify.mjs'
import './round6.mjs'
import {figure} from './figure.mjs'

const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8').replaceAll('\r\n','\n')
const data=read('data/observations.jsonl').trim().split('\n').map(JSON.parse)
const awards=JSON.parse(read('data/awards.json'))
assert.equal(awards.length,25)
for(const a of awards)assert.ok(data.some(r=>r.id===a.id&&r.round===a.round))
const featured=awards.filter(r=>r.redacted)
assert.equal(featured.length,1)
assert.equal(featured[0].id,255)
assert.equal(featured[0].excerpt.replace(/<div[^>]*>[^<]+<\/div>/,''),featured[0].visible)
const extra=JSON.parse(read('data/award6.json'))
const row=read('data/round6.jsonl').trim().split('\n').map(JSON.parse).find(x=>x.id===extra.id)
assert.equal(extra.round,6)
assert.deepEqual([row.arm,row.cell,row.finish],[1,'number-1',extra.finish])
const exhibits=[...awards,extra]
assert.equal(new Set(exhibits.map(x=>x.round+'/'+x.id)).size,26)
const gallery=read('docs/index.html')
for(const item of exhibits)assert.ok(gallery.includes(JSON.stringify(item).replaceAll('<','\\u003c').replaceAll('>','\\u003e')))
assert.equal(read('docs/tv.svg').trim(),figure.trim())
const report=read('docs/report.html')
assert.ok(report.includes(figure))
assert.equal(report.match(/<section\b/g).length,7)
console.log('PASS / 6 rounds, 3307 observations, 26 exhibits, 7 report sections')

const md=read('AWARDS.md')
assert.equal(md.match(/^### /gm).length,26)
for(const item of exhibits)assert.ok(md.includes(item.excerpt.replace(/[ \t]+$/gm,'')))
assert.match(gallery,/<a href="\.\/report\.pdf" target="_blank" rel="noopener noreferrer"/)
assert.ok(read('docs/report.pdf').startsWith('%PDF-'))
for(const file of ['README.md','AWARDS.md','METHODS.md']){
 for(const [,url] of read(file).matchAll(/\]\(([^)]+)\)/g)){
  if(!url.startsWith('https://'))assert.ok(fs.existsSync(new URL('../'+url,import.meta.url)),url)
 }
}
console.log('PASS / gallery and local links')
