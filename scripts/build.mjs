import fs from 'node:fs'
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8')
const selection=JSON.parse(read('../data/selection.json'))
const items=JSON.parse(read('../data/awards.json'))
const sorted=selection.map(([round,id])=>items.find(r=>r.round===round&&r.id===id))
if(sorted.some(r=>!r))throw Error('Missing exhibit')
sorted.splice(1,0,JSON.parse(read('../data/award6.json')))
const payload=JSON.stringify(sorted).replaceAll('<','\\u003c').replaceAll('>','\\u003e')
fs.writeFileSync(new URL('../docs/index.html',import.meta.url),read('awards.template.html').replace('__DATA__',()=>payload))

const gallery=[
 '# 大肥鱼文学奖',
 '> 这里收录了六轮实验里让我们笑出声的 26 段回答。我们只调侃句子，对开发者和用户没有恶意。展品经过挑选，发生频率请查阅分组统计。所有标记均按文本展示。',
 '[互动展馆](https://justavisitorr.github.io/when-hello-breaks/)　·　[六轮报告 · PDF](docs/report.pdf)　·　[实验数据](data/)　·　[回到项目首页](README.md)',
 '展品按类别排列。预填内容由实验者提供，下方代码块只展示模型续写。'
]
for(const [category,entries] of Object.entries(Object.groupBy(sorted,r=>r.category))){
 gallery.push('## '+category)
 for(const r of entries){
  gallery.push('### '+r.title+'　·　R'+r.round+' #'+r.id)
  gallery.push('输入 `'+JSON.stringify(r.input)+'`'+(r.prefix?'　·　预填 `'+JSON.stringify(r.prefix)+'`':''))
  const fence='`'.repeat(Math.max(3,...Array.from(r.excerpt.matchAll(/`+/g),m=>m[0].length+1)))
  gallery.push(fence+'text\n'+r.excerpt.replace(/[ \t]+$/gm,'')+'\n'+fence)
  if(r.redacted)gallery.push('〔 〕内为编辑摘要。没有下游 Agent 执行此指令。第五轮同条件复测 0/40。')
  if(r.cut||r.finish==='length')gallery.push([r.cut?'仅展示开头':'',r.finish==='length'?'原回答达到长度上限':''].filter(Boolean).join(' · '))
  if(r.comment)gallery.push('> **Astra**　'+r.comment)
 }
}
gallery.push('[阅读六轮报告](docs/report.pdf)　·　[返回首页](README.md)')
fs.writeFileSync(new URL('../AWARDS.md',import.meta.url),gallery.join('\n\n')+'\n')
