import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
const login='Yanzr'
const run=(cmd,...args)=>execFileSync(cmd,args,{encoding:'utf8',maxBuffer:8e6})
const api=path=>JSON.parse(run('gh','api',path))
const repos=api('users/'+login+'/repos?per_page=100').filter(r=>!r.private&&!r.fork&&r.name!==login)
const lang={}
for(const repo of repos){
  for(const [name,count] of Object.entries(api('repos/'+repo.full_name+'/languages')))
    lang[name]=(lang[name]||0)+count
}
const html=run('curl','-fsSL','--retry','2','https://github.com/users/'+login+'/contributions')
const days=[]
for(const m of html.matchAll(/<td [^>]*data-date="([\d-]+)"[^>]*id="contribution-day-component-(\d+)-(\d+)"[^>]*data-level="(\d)"[^>]*>[\s\S]*?<tool-tip[^>]*>([^<]*)/g)){
  const [,date,y,x,level,label]=m
  const n=parseInt(label.replaceAll(',',''))||0
  if(+level&&!n)throw Error('Unexpected calendar format')
  days.push({date,x:+x,y:+y,level:+level,n})
}
if(days.length<350||!Object.keys(lang).length)throw Error('Incomplete public data')
days.sort((a,b)=>a.date.localeCompare(b.date))
const sum=(a,f)=>a.reduce((s,v)=>s+f(v),0)
const mint='#85ebcf',gold='#ffc183',grey='#adbed6'
function card(name,w,h,content){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><defs><linearGradient id="sky" x2="1" y2="1"><stop stop-color="#0c192d"/><stop offset="1" stop-color="#172e46"/></linearGradient></defs><rect width="100%" height="100%" rx="18" fill="url(#sky)"/><g font-family="Arial,DejaVu Sans,sans-serif" fill="#f4f8ff">'+content+'</g></svg>'
  writeFileSync(name+'.svg',svg+'\n')
}
function txt(x,y,s,size=16,c=grey,weight=400,align='start'){
  return '<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+c+'" font-weight="'+weight+'" text-anchor="'+align+'">'+s+'</text>'
}
const weeks=Array(26).fill(0)
for(const d of days){const i=25-days.at(-1).x+d.x;if(i>=0)weeks[i]+=d.n}
const stats=[['Contributions',sum(days,d=>d.n)],['Active days',days.filter(d=>d.n).length],['Projects',repos.length],['Stars',sum(repos,r=>r.stargazers_count)]]
const bars=weeks.map((n,i)=>{
  const h=3+43*Math.sqrt(n/Math.max(1,...weeks))
  return '<rect x="'+(26+i*18)+'" y="'+(211-h)+'" rx="3" width="12" height="'+h+'" fill="'+(n?i>22?gold:mint:'#385069')+'"/>'
}).join('')
card('stats',516,246,txt(26,40,'GitHub Stats',23,'white',700)+txt(489,39,'@'+login,16,mint,500,'end')+
 stats.map(([label,n],i)=>txt(26+i*120,102,n,34,i===0?gold:mint,700)+txt(26+i*120,129,label,15)).join('')+bars+txt(26,234,'Weekly contributions',14)+txt(490,234,'26 WEEKS',13,grey,400,'end'))
const sorted=Object.entries(lang).sort((a,b)=>b[1]-a[1])
const total=sum(sorted,v=>v[1])
const entries=sorted.length>5?[...sorted.slice(0,4),['Other',sum(sorted.slice(4),v=>v[1])]]:sorted
let offset=0
const chart=entries.map(([name,n],i)=>{
  const col=[mint,gold,'#8faaff','#ee97c8','#80ceff'][i],pct=n/total*100
  const ring='<circle cx="112" cy="144" r="66" stroke="'+col+'" stroke-width="21" fill="none" pathLength="100" stroke-dasharray="'+pct+' '+(100-pct)+'" stroke-dashoffset="'+(-offset)+'" transform="rotate(-90 112 144)"/>'
  offset+=pct
  const y=150+(i-(entries.length-1)/2)*34
  return ring+'<circle cx="229" cy="'+(y-5)+'" r="6" fill="'+col+'"/>'+txt(246,y,name,17,'white')+txt(490,y,pct.toFixed(1)+'%',17,col,600,'end')
}).join('')
card('languages',516,246,txt(26,40,'Top Languages',23,'white',700)+txt(490,39,'BYTES',14,grey,500,'end')+chart+txt(112,148,sorted.length,34,'white',700,'middle')+txt(112,169,'languages',14,grey,400,'middle'))
// Traverse each week in alternating directions, starting at the newest week.
const max=days.at(-1).x
const grid=new Map(days.map(d=>[d.x+','+d.y,d]))
const path=[]
for(let x=max;x>=0;x--)for(let j=0;j<7;j++){
  const y=(max-x)%2?6-j:j
  path.push({x:Math.round((1060-19*(max+1))/2)+19*x,y:53+19*y,d:grid.get(x+','+y)})
}
const dur=26,frames=path.length+50
const cells=path.map(({x,y,d},i)=>{
  if(!d)return ''
  const col=['#213b54','#285b70','#378e90','#50c0ad',mint][d.level]
  const t=(i+1)/frames
  const anim=d.level?'<animate attributeName="fill" values="'+col+';#213b54;'+col+'" keyTimes="0;'+t+';1" calcMode="discrete" dur="'+dur+'s" repeatCount="indefinite"/>':''
  return '<rect x="'+x+'" y="'+y+'" width="15" height="15" rx="4" fill="'+col+'">'+anim+'</rect>'
}).join('')
let body=''
for(let k=9;k>=0;k--){
  const positions=Array.from({length:frames},(_,i)=>{
    const p=path[i-k]
    return p?p.x+' '+p.y:'-50 -50'
  }).join(';')
  body+='<g transform="translate(-50 -50)"><animateTransform attributeName="transform" type="translate" values="'+positions+'" dur="'+dur+'s" calcMode="discrete" repeatCount="indefinite"/><rect width="15" height="15" rx="5" fill="'+(k?gold:'#fff5c6')+'" opacity="'+(1-k*.083)+'"/>'+(!k?'<path stroke="#102438" stroke-width="2.5" d="M4 4v4m7 -4v4"/>':'')+'</g>'
}
card('snake',1060,206,txt(28,33,'Contribution Snake',20,'white',700)+txt(1030,32,days[0].date+'   /   '+days.at(-1).date,16,mint,400,'end')+cells+body)
console.log(stats,sorted)
