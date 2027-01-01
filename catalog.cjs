const video=/\.(mp4|m4v|mkv|webm|mov|avi|ogv|ts|mpeg|mpg)$/i
const stem=s=>s.replace(/(?:\.(?:mkv|mp4|m4v|webm|mov|avi|ogv|ts|mpeg|mpg)(?:\s*\(\d+\))?)+$/i,'')
const clean=s=>s.replace(/[._-]+/g,' ').replace(/\s+/g,' ').trim()
const norm=s=>clean(s.normalize('NFKC')).toLowerCase()
function detect(path){
 const parts=path.split('/'),base=clean(stem(parts.pop())), dir=clean(parts.join(' '))
 const pair=base.match(/(?:^|\b|(?<=\D))(?:s(?:eason|eas|n)?\s*)?(\d{1,2})\s*(?:x|e(?:pisode|p|pisod|ps)?)\s*0*(\d{1,4})\b/i)
 const season=s=>s.match(/\b(?:s(?:eason|eas|n)?|series)\s*(\d{1,2})(?=\D|$)/i)?.[1]
 const s=Number(pair?.[1]??season(base)??season(dir)??dir.match(/(?:^| )(\d{1,2})$/)?.[1]??1)
 const marker=pair||base.match(/\b(?:episode|episo?d?|eps?|e|part|pt|chapter)\s*#?\s*(\d{1,4})\b/i)
 const rest=base.replace(/\b(?:480|720|1080|2160)p?\b.*|\b(?:web dl|bluray|hdtv|x26[45])\b.*/i,'').trim()
 const n=pair?.[2]??marker?.[1]??rest.match(/^(\d{1,3})\b|\b(\d{1,3})$/)?.[0]
 const label=marker?clean(base.slice(marker.index+marker[0].length)).replace(/^episode\s*\d+\s*/i,'').replace(/\b(?:\d{3,4}p|web dl|hdtv|bluray|x26[45])\b.*/i,'').trim():rest
 return {s,e:n==null?null:Number(n),label:label===String(n)?'':label}
}
function build(files,art={}){
 const groups=new Map(),imgs=new Map(files.filter(f=>/\.(jpg|jpeg|webp|png)$/i.test(f.key)).map(f=>[f.key.replace(/\.[^.]+$/,'').toLowerCase(),f.key]))
 for(const f of files){
 if(!video.test(f.key))continue
 const [id,...tail]=f.key.slice(7).split('/'), series=!!tail.length
 if(!id)continue
 const title=series?clean(id):clean(stem(id))
 if(!groups.has(id)){
 let image=(series?['/backdrop','/cover','/poster','/folder'].map(x=>id+x):[stem(id)]).map(x=>imgs.get('movies/'+x.toLowerCase())).find(Boolean)
 groups.set(id,{id,title,series,image,art:art[id],date:'',items:[]})
 }
 const g=groups.get(id)
 if(f.date>g.date)g.date=f.date
 g.items.push({...f,...(series?detect(tail.join('/')):{})})
 }
 for(const g of groups.values())if(g.series){
 const a=g.items.sort((a,b)=>a.key.localeCompare(b.key,'en',{numeric:true}))
 const used=new Set(a.filter(i=>i.e!=null).map(i=>i.s+'-'+i.e))
 for(const i of a)if(i.e==null){i.e=1;while(used.has(i.s+'-'+i.e))i.e++;used.add(i.s+'-'+i.e)}
 a.sort((a,b)=>a.s-b.s||a.e-b.e)
 }
 return [...groups.values()].sort((a,b)=>b.date.localeCompare(a.date))
}
function find(all,id){
 return all.find(t=>t.id===id)||all.find(t=>norm(t.id)===norm(id))||all.find(t=>norm(t.title)===norm(id))
}
module.exports={build,find,detect}
