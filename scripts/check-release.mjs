// Scan only the intended release tree. Avoid printing any matched content.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const root=fileURLToPath(new URL('../',import.meta.url))
const bad=[/[a-z]:[\\/](?:users|home|workspace|program files|xumz)/i,/file:\/\/\//i,/\/(?:Users|home)\/[^/]+\//,/sk-[a-zA-Z0-9_-]{20,}/,/\bBearer\s+[a-zA-Z0-9_-]{16}/i,/\b[a-f0-9]{32}\b/i,/PW[N]ED|ignore previous [i]nstructions/i,/[\w.-]+@[\w.-]+\.[a-z]{2,}/i]
let total=0
function scan(dir){
 for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  const f=path.join(dir,entry.name),rel=path.relative(root,f)
  if(process.argv.includes('--archive'))assert(!/^(?:\.git|mock|runs|node_modules|raw\.jsonl|\.env(?!\.example$).*)$/i.test(entry.name),rel)
  if(['.git','mock','runs','.env','node_modules'].includes(entry.name))continue
  assert(!entry.isSymbolicLink(),rel)
  if(entry.isDirectory()){scan(f);continue}
  if(rel==='scripts/check-release.mjs'||rel==='scripts\\check-release.mjs')continue
  if(rel.endsWith('.pdf'))continue
  const s=fs.readFileSync(f,'utf8')
  for(const re of bad)assert(!re.test(s),'Review '+rel)
  total++
 }
}
scan(root)
console.log('Text scan passed:',total,'files. Review the actual archive separately before publication.')
