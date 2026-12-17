import {series} from './tv.mjs'
const blue='#005f78',orange='#c34c29',ink='#16384e'
const x=i=>94+i*170, y=v=>94-99*Math.log10(v)
const text=(x,y,s,color=ink,size=16,weight=400,align='middle')=>
 '<text x="'+x+'" y="'+y+'" fill="'+color+'" font-size="'+size+'" font-weight="'+weight+'" text-anchor="'+align+'">'+s+'</text>'
const line=(x,y,u,v,c,w=1)=>'<path d="M'+x+' '+y+' L'+u+' '+v+'" stroke="'+c+'" stroke-width="'+w+'"/>'
const mark=(u,v,c,r=6)=>c===blue?'<circle cx="'+u+'" cy="'+v+'" r="'+r+'" fill="'+c+'" stroke="white" stroke-width="2"/>':
 '<rect x="'+(u-r)+'" y="'+(v-r)+'" width="'+2*r+'" height="'+2*r+'" fill="'+c+'" stroke="white" stroke-width="2"/>'
let a='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 514" role="img" aria-label="编号与换行两条预填路径的平均 TV 下界，纵轴使用对数刻度" font-family="Microsoft YaHei,Arial,sans-serif"><rect width="860" height="514" rx="12" fill="#f6f9fa"/>'
a+=text(24,37,'平均 TV 下界',ink,19,700,'start')+text(157,37,'对数刻度','#526f80',15,400,'start')
for(const [i,c,name] of [[0,blue,'编号路径'],[1,orange,'换行路径']]){
 const u=546+i*148
 a+=line(u,31,u+32,31,c,3)+mark(u+16,31,c)+text(u+43,37,name,c,16,700,'start')
}
for(const v of [1,.1,.01,.001]){
 a+=line(80,y(v),815,y(v),'#cbd8dc')+text(68,y(v)+6,String(v),'#516878',16,400,'end')
}
for(let i=0;i<5;i++){
 a+=text(x(i),464,['#','#1','#1 I','#1 I help','#1 I help you'][i],blue,17,700)
 a+=text(x(i),493,['↵','↵ can','↵ can I','↵ can I help','↵ can I help you'][i],orange,16,600)
}
for(const [key,c,shift,dy] of [['number',blue,-4,[-19,-20,-23,-23,34]],['newline',orange,4,[0,38,-29,36,-20]]]){
 const records=series(key)
 for(const [i,r] of records.entries()){
  const xx=x(i)+shift
  for(const [j,p] of r.pairs.entries()){
   a+='<circle cx="'+(xx+(j-4.5)*3.1)+'" cy="'+y(p.lo)+'" r="2.6" fill="'+c+'" opacity=".32"/>'
  }
 }
 a+='<polyline points="'+records.map((r,i)=>(x(i)+shift)+','+y(r.lo)).join(' ')+'" fill="none" stroke="'+c+'" stroke-width="3.6" stroke-linejoin="round"/>'
 for(const [i,r] of records.entries()){
  const u=x(i)+shift,v=y(r.lo)
  a+=mark(u,v,c,6.5)
  if(i!==0||key==='number')a+=text(i?u:x(0),v+dy[i],r.lo.toFixed(4),i?c:ink,17,700)
 }
}
export const figure=a+'</svg>'
