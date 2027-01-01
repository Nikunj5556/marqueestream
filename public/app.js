'use strict'
const $=s=>document.querySelector(s),main=$('main'),screenBox=$('#screen'),v=$('video')
const icons={
 play:'M6 3L21 12 6 21Z',pause:'M5 4H10V20H5Z M14 4H19V20H14Z',next:'M4 4L16 12 4 20Z M18 4H20V20H18Z',
 search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6',refresh:'M21 4v6h-6M3 20v-6h6M4 9a8.5 8.5 0 0 1 16-1l1 2M3 14l1 2a8.5 8.5 0 0 0 16-1',
 plus:'M12 4v16M4 12h16',check:'M3 12l6 6L21 5',info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.5',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',leave:'M21 12H3M11 4l-8 8 8 8',close:'M5 5l14 14M19 5L5 19',
 sound:'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 4q8 8 0 16',mute:'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6M22 9l-6 6',
 pip:'M3 4H21V20H3ZM12 11h7v6h-7Z',full:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
 episodes:'M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5',
 subs:'M2 5H22V19H2ZM10 10H6v4h4M18 10h-4v4h4',
 rew:'M4 9V3M4 9h6M4 9a9 9 0 1 1 0 8',fwd:'M20 9V3M20 9h-6M20 9a9 9 0 1 0 0 8'}
function icon(name,size=23){
 return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" stroke="currentColor" stroke-width="'+(size>30?1.4:1.9)+'" stroke-linecap="round" stroke-linejoin="round" fill="'+(['play','pause','next'].includes(name)?'currentColor':'none')+'"><path d="'+icons[name]+'"/>'+(['rew','fwd'].includes(name)?'<text x="12" y="16" text-anchor="middle" font-size="7" stroke="none" fill="currentColor">10</text>':'')+'</svg>'
}
for(const el of document.querySelectorAll('button[id]'))if(icons[el.id])el.innerHTML=icon(el.id,['rew','fwd'].includes(el.id)?40:23)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const norm=s=>s.normalize('NFKC').replace(/[._\s-]+/g,' ').trim().toLowerCase()
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('mq:'+k))??d}catch{return d}}
const write=(k,d)=>{try{localStorage.setItem('mq:'+k,JSON.stringify(d))}catch{}}
const progress=read('history',{}),saved=new Set(read('saved',[])),tabs=['Home','Movies','Series','My List']
let all=[],tab='Home',slide=0,focusTitle,current,index=0,timeout,query='',serial=0
const route=t=>'/Movies/'+encodeURIComponent(t.id)
const latest=t=>t.items.reduce((best,i)=>(progress[i.key]?.at||0)>(progress[best.key]?.at||0)?i:best,t.items[0])
function resume(t){
 let i=t.items.indexOf(latest(t))
 if(progress[t.items[i].key]?.done)i=(i+1)%t.items.length
 return i
}
const ep=i=>'S'+i.s+' · E'+i.e
function notify(s){clearTimeout(timeout);$('#toast').textContent=s;$('#toast').hidden=false;timeout=setTimeout(()=>$('#toast').hidden=true,2800)}
async function get(url){
 const r=await fetch(url,{cache:'no-store'})
 if(!r.ok)throw Error('Unavailable')
 return r.json()
}
function go(path,view='Home'){
 history.pushState({view},'',path);tab=view;slide=0;render();scrollTo(0,0)
}
onpopstate=()=>{if(current)closeVideo();tab=history.state?.view||'Home';render()}
$('#brand').onclick=e=>{e.preventDefault();go('/')}
$('#search').onclick=()=>{query='';go('/','Search')}
$('#profile').onclick=()=>$('#settings').showModal()
$('#done').onclick=()=>$('#settings').close()
$('#auto').checked=read('auto',true)
$('#auto').onchange=e=>write('auto',e.target.checked)
$('#refresh').onclick=()=>load(true)
async function load(force=false){
 $('#refresh').disabled=true
 try{
 all=await get('/api/library'+(force?'?refresh=1':''))
 render()
 if(force)notify('Library updated')
 }catch(err){
 if(all.length)notify('Could not refresh. Try again.')
 else main.innerHTML='<div class="center"><h2>Can’t open the library</h2>Check the network and S3 access.<button class="primary" data-retry>Try again</button></div>'
 }finally{$('#refresh').disabled=false}
}
const features={
 'drishyam 2':['2022','Crime thriller','Seven years after a disappearance, a fresh investigation threatens the quiet life Vijay Salgaonkar has built for his family.'],
 'scam 1992':['2020','Financial drama','In the trading rings of Bombay, a stockbroker rises from humble beginnings to the centre of a financial scandal.'],
 'love per square feet':['2018','Romantic comedy','Two Mumbai strangers team up to buy their dream home. The catch? They have to convince everyone they’re a couple.'],
 'dhindora':['Comedy','One unexpected win turns a middle-class family’s ordinary life upside down.'],
 'marvel':['Fantasy','A banished prince must learn what makes a hero after losing the power of his hammer.']
}
function picks(){
 const list=Object.keys(features).map(k=>all.find(t=>norm(t.title)===k)).filter(Boolean)
 return list.concat(all.filter(t=>!list.includes(t))).slice(0,5)
}
function art(t,hero=false){
 const hue=[...t.title].reduce((a,c)=>a+c.charCodeAt(0),0)%360
 return t.art?'<img class="art" alt="" '+(hero?'fetchpriority="high"':'loading="lazy"')+' src="'+esc(t.art)+'">':'<div class="art" style="background:radial-gradient(ellipse at 75% 25%,hsl('+hue+' 50% 48%),transparent 70%),linear-gradient(120deg,#080d19,hsl('+(hue+50)+' 50% 20%))"></div>'
}
function bar(i){
 const p=progress[i.key]
 return p?'<div class="bar"><i style="width:'+(p.done?100:Math.min(100,p.pos/p.duration*100))+'%"></i></div>':''
}
function card(t){
 const i=latest(t)
 return '<a class="card" data-id="'+all.indexOf(t)+'" href="'+route(t)+'">'+art(t)+'<div><b>'+esc(t.title)+'</b>'+(t.series?'<small>'+(progress[i.key]?ep(i):t.items.length+(t.items.length===1?' episode':' episodes'))+'</small>':'')+'</div>'+bar(i)+'</a>'
}
function row(name,list){
 if(!list.length)return ''
 return '<section class="row"><div class="rowhead"><h2>'+esc(name)+'</h2><div><button title="Scroll left" data-scroll="-1">'+icon('left')+'</button><button title="Scroll right" data-scroll="1">'+icon('right')+'</button></div></div><div class="rail">'+list.map(card).join('')+'</div></section>'
}
function hero(t,detail=false){
 const i=t.items[resume(t)],p=progress[i.key],info=features[norm(t.title)]||[],meta=[t.series?'Series':'Movie',...info.slice(0,-1)]
 if(t.series)meta.push(t.items.length+' episode'+(t.items.length===1?'':'s'))
 const play=p&&!p.done?'Resume':t.series?'Play S'+i.s+' E'+i.e:'Play'
 const inList=saved.has(t.id)
 return '<section class="hero">'+art(t,true)+'<div class="copy"><div class="kicker">'+(detail?'Your library':'Featured '+(t.series?'series':'movie'))+'</div><h1 class="'+(t.title.length>16?'long':'')+'">'+esc(t.title)+'</h1><div class="meta">'+meta.map(esc).join('<i></i>')+'</div>'+(info.length?'<p>'+esc(info.at(-1))+'</p>':'')+'<div class="actions"><button class="primary" data-play="'+resume(t)+'">'+icon('play',19)+play+'</button>'+
 (!detail?'<a class="secondary" data-id="'+all.indexOf(t)+'" href="'+route(t)+'">'+icon('info',21)+'More info</a>':p&&!p.done?'<button class="secondary" data-start>Restart</button>':'')+
 '<button class="'+(detail?'secondary':'round')+'" data-save title="'+(inList?'Remove from My List':'Add to My List')+'">'+icon(inList?'check':'plus')+(detail?'My List':'')+'</button></div></div>'+
 (detail?'':'<div class="pages">'+picks().map((item,j)=>'<button title="'+esc(item.title)+'" class="'+(slide===j?'active':'')+'" data-slide="'+j+'"></button>').join('')+'</div>')+'</section>'
}
function episodes(t,season){
 const seasons=[...new Set(t.items.map(i=>i.s))]
 return '<div class="rowhead"><h2>Episodes</h2><select aria-label="Season" data-season>'+seasons.map(s=>'<option value="'+s+'" '+(s===season?'selected':'')+'>Season '+s+'</option>').join('')+'</select></div>'+t.items.map((i,j)=>i.s===season?'<button class="ep '+(current&&index===j?'active':'')+'" data-play="'+j+'">'+icon('play',17)+'<span>'+i.e+'. '+esc(i.label||'Episode '+i.e)+'<small>'+esc(i.key.split('/').pop())+'</small></span>'+bar(i)+'</button>':'').join('')
}
function grid(list){
 return list.length?'<div class="grid">'+list.map(card).join('')+'</div>':'<div class="center">'+(tab==='My List'?'Use the + button on a title to save it here.':'No titles found.')+'</div>'
}
function solid(){$('header').classList.toggle('solid',scrollY>25||tab!=='Home')}
onscroll=solid
function render(){
 const path=location.pathname
 let id=''
 try{id=decodeURIComponent(path.match(/^\/Movies\/([^/]+)\/?$/)?.[1]||'')}catch{}
 const detail=!['/','/index.html','/Movies','/Movies/'].includes(path)
 focusTitle=detail?(all.find(t=>t.id===id)||all.find(t=>norm(t.id)===norm(id))||all.find(t=>norm(t.title)===norm(id))):null
 document.title=(focusTitle?.title||tab)+' • Marquee'
 $('nav').innerHTML=tabs.map(t=>'<button class="'+(t===(focusTitle?(focusTitle.series?'Series':'Movies'):tab)?'active':'')+'">'+t+'</button>').join('')
 solid()
 if(detail&&!focusTitle){main.innerHTML='<div class="center"><h2>404 · Title not found</h2><a class="primary" href="/">Back home</a></div>';return}
 if(!all.length){main.innerHTML='<div class="center"><h2>Your library is empty</h2>Add videos to Movies/ in S3, then refresh.</div>';return}
 const films=all.filter(t=>!t.series),shows=all.filter(t=>t.series),mine=all.filter(t=>saved.has(t.id))
 if(detail){
 const t=focusTitle
 main.innerHTML=hero(t,true)+(t.series?'<section class="epwrap">'+episodes(t,t.items[resume(t)].s)+'</section>':'')+row('More '+(t.series?'series':'movies'),(t.series?shows:films).filter(x=>x!==t))
 }else if(tab==='Home'){
 const ongoing=all.filter(t=>{const p=progress[latest(t).key];return p&&(!p.done||resume(t)>0)}).sort((a,b)=>progress[latest(b).key].at-progress[latest(a).key].at)
 focusTitle=picks()[slide]||all[0]
 main.innerHTML=hero(focusTitle)+row('Continue watching',ongoing)+row('Recently added',all.slice(0,12))+row('Series',shows)+row('Movies',films)+row('My List',mine)
 }else if(tab==='Search'){
 main.innerHTML='<div class="page"><input type="search" class="searchbox" aria-label="Search library" placeholder="Search movies, series and episodes"><div id="results"></div></div>'
 const input=$('.searchbox');input.value=query;input.oninput=()=>{query=input.value;$('#results').innerHTML=grid(all.filter(t=>t.items.some(i=>norm(i.key).includes(norm(query)))))};input.oninput();input.focus()
 }else main.innerHTML='<div class="page"><h2>'+tab+'</h2>'+grid(tab==='Movies'?films:tab==='Series'?shows:mine)+'</div>'
}
$('nav').onclick=e=>{if(e.target.matches('button'))go('/',e.target.textContent)}
main.onclick=e=>{
 const a=e.target.closest('a,button');if(!a||e.ctrlKey||e.metaKey)return
 const d=a.dataset
 if('id'in d){e.preventDefault();go(route(all[d.id]))}
 if('slide'in d){slide=+d.slide;focusTitle=picks()[slide];$('.hero').outerHTML=hero(focusTitle)}
 if('scroll'in d){const r=a.closest('.row').querySelector('.rail');r.scrollBy({left:r.clientWidth*.8*d.scroll,behavior:'smooth'})}
 if('retry'in d)load(true)
 if('save'in d){const id=focusTitle.id;saved.has(id)?saved.delete(id):saved.add(id);write('saved',[...saved]);render();notify(saved.has(id)?'Added to My List':'Removed from My List')}
 if('play'in d)play(focusTitle,+d.play)
 if('start'in d)play(focusTitle,resume(focusTitle),true)
}
document.onchange=e=>{if(e.target.matches('[data-season]'))e.target.parentElement.parentElement.innerHTML=episodes(current||focusTitle,+e.target.value)}
const aside=$('aside'),up=$('#up'),issue=$('#issue'),buffer=$('#buffer'),seek=$('#seek')
let idle,lastSave=0,cancelled=false,subURL,loaded=false
const hasNext=()=>current&&index+1<current.items.length
const clock=n=>{n=Math.max(0,Math.floor(n||0));return (n>=3600?Math.floor(n/3600)+':':'')+String(Math.floor(n/60)%60).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
function wake(){
 screenBox.classList.remove('idle');clearTimeout(idle)
 if(!v.paused&&aside.hidden)idle=setTimeout(()=>screenBox.classList.add('idle'),3100)
}
function save(done=false){
 if(!current||!loaded||!Number.isFinite(v.duration)||(!done&&(!v.currentTime||v.ended)))return
 progress[current.items[index].key]={pos:v.currentTime,duration:v.duration,at:Date.now(),done}
 write('history',progress);lastSave=Date.now()
}
function release(){
 loaded=false;v.onerror=null;v.onloadedmetadata=null;v.pause();v.removeAttribute('src');v.replaceChildren();v.load()
 if(subURL)URL.revokeObjectURL(subURL)
 subURL=null;$('#subs').style.color=''
}
function fail(msg){
 buffer.hidden=true;issue.hidden=false;issue.innerHTML=msg+'<br><button class="primary" id="retry">Retry</button><button id="back" class="secondary">Back</button>'
 $('#retry').onclick=()=>play(current,index);$('#back').onclick=closeVideo;wake()
}
async function play(t,j,start=false){
 if(!t?.items[j])return
 const token=++serial
 save();release();current=t;index=j;cancelled=false;lastSave=Date.now()
 const i=t.items[j],p=progress[i.key]
 document.body.style.overflow='hidden';screenBox.hidden=false;aside.hidden=issue.hidden=up.hidden=true;buffer.hidden=false
 $('#now').textContent=t.title+(t.series?'  •  '+ep(i):'')
 $('#next').hidden=!hasNext();$('#episodes').hidden=!t.series
 $('#pip').hidden=!document.pictureInPictureEnabled
 seek.value=0;$('#time').textContent='00:00';wake()
 try{
 const {url}=await get('/api/play?key='+encodeURIComponent(i.key))
 if(token!==serial)return
 v.onloadedmetadata=()=>{
 loaded=true
 v.playbackRate=parseFloat($('#rate').value)
 if(!start&&p&&!p.done&&p.pos<v.duration-1)v.currentTime=p.pos
 update()
 }
 v.onerror=()=>fail(v.error?.code===2?'Connection interrupted. Retry to renew the stream.':'This stream could not be opened. Check your connection or try an H.264/AAC MP4 copy.')
 v.src=url
 await v.play()
 }catch(e){if(token===serial&&e.name!=='AbortError'){buffer.hidden=true;if(e.name!=='NotAllowedError'&&issue.hidden)fail('Could not open this video. Check S3 access or the media format.')}}
}
function closeVideo(){
 ++serial;save();release();current=null;screenBox.hidden=true;document.body.style.overflow=''
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
 const offsets=[...document.querySelectorAll('.rail')].map(r=>r.scrollLeft)
 render();document.querySelectorAll('.rail').forEach((r,i)=>r.scrollLeft=offsets[i]||0)
}
function update(){
 const d=v.duration,pos=v.currentTime
 if(!current||!loaded||!Number.isFinite(d))return
 seek.max=d;seek.value=pos;$('#time').textContent=clock(pos)+' / '+clock(d)
 if(Date.now()-lastSave>4000&&!v.paused)save()
 const remain=Math.ceil(d-pos)
 if(remain<=12&&hasNext()&&!cancelled&&$('#auto').checked){
 up.hidden=false
 up.innerHTML='<b>Up next · '+ep(current.items[index+1])+'</b><br><button class="primary" data-next>Play in '+remain+'s</button> <button data-cancel>Cancel</button>'
 }else up.hidden=true
}
v.ontimeupdate=update
v.onended=()=>{
 if(!current)return
 save(true)
 if(hasNext()&&!cancelled&&$('#auto').checked)play(current,index+1)
 else {wake();up.hidden=!hasNext();up.innerHTML='<button class="primary" data-next>Play next episode</button>'}
}
up.onclick=e=>{if(e.target.hasAttribute('data-next'))play(current,index+1);else if(e.target.hasAttribute('data-cancel')){cancelled=true;up.hidden=true}}
v.onwaiting=()=>{if(current&&issue.hidden)buffer.hidden=false}
v.oncanplay=v.onplaying=()=>buffer.hidden=true
function state(){
 $('#toggle').innerHTML=icon(v.paused?'play':'pause',35);$('#toggle').title=v.paused?'Play':'Pause';wake()
 if(v.paused)save()
}
v.onpause=v.onplay=state;state()
const toggle=()=>v.paused?v.play().catch(()=>{}):v.pause()
function jump(delta){if(loaded){v.currentTime=Math.max(0,Math.min(v.duration,v.currentTime+delta));wake()}}
$('#toggle').onclick=toggle;$('#rew').onclick=()=>jump(-10);$('#fwd').onclick=()=>jump(10)
$('#leave').onclick=closeVideo;$('#next').onclick=()=>play(current,index+1)
$('#episodes').onclick=()=>{aside.hidden=!aside.hidden;aside.innerHTML=episodes(current,current.items[index].s);wake()}
aside.onclick=e=>{const a=e.target.closest('[data-play]');if(a)play(current,+a.dataset.play)}
seek.oninput=()=>{if(loaded)v.currentTime=+seek.value;wake()}
$('#volume').oninput=e=>{v.volume=+e.target.value;v.muted=false}
$('#sound').onclick=()=>v.muted=!v.muted
v.onvolumechange=()=>{$('#sound').innerHTML=icon(v.muted||!v.volume?'mute':'sound');$('#volume').value=v.muted?0:v.volume}
$('#rate').onchange=e=>v.playbackRate=parseFloat(e.target.value)
$('#pip').onclick=async()=>{try{if(document.pictureInPictureElement)await document.exitPictureInPicture();else await v.requestPictureInPicture()}catch{notify('Picture in picture unavailable')}}
async function full(){
 try{if(document.fullscreenElement)await document.exitFullscreen();else if(screenBox.requestFullscreen)await screenBox.requestFullscreen();else v.webkitEnterFullscreen()}catch{notify('Fullscreen unavailable')}
}
$('#full').onclick=full
$('#subs').onclick=()=>{
 if(subURL){const tr=v.textTracks[0];tr.mode=tr.mode==='showing'?'disabled':'showing';$('#subs').style.color=tr.mode==='showing'?'var(--mint)':''}
 else $('#subfile').click()
}
$('#subfile').onchange=async e=>{
 const f=e.target.files[0],token=serial;if(!f)return
 let text=await f.text();e.target.value=''
 if(token!==serial)return
 if(!text.startsWith('WEBVTT'))text='WEBVTT\n\n'+text.replace(/(\d\d:\d\d:\d\d),(\d{3})/g,'$1.$2')
 const tr=document.createElement('track')
 tr.kind='subtitles';tr.label=f.name;tr.default=true;tr.src=subURL=URL.createObjectURL(new Blob([text],{type:'text/vtt'}))
 v.append(tr);tr.track.mode='showing';$('#subs').style.color='var(--mint)'
}
screenBox.onpointermove=e=>{if(e.pointerType==='mouse')wake()}
screenBox.onfocusin=wake
$('#shade').onclick=e=>{
 if(e.target!==$('#shade'))return
 if(!aside.hidden){aside.hidden=true;wake();return}
 if(matchMedia('(pointer: coarse)').matches){if(screenBox.classList.contains('idle'))wake();else if(!v.paused)screenBox.classList.add('idle')}
 else toggle()
}
document.addEventListener('keydown',e=>{
 if(!current||e.target.matches('select,input'))return
 if(e.key===' '&&e.target.matches('button')&&e.target.matches(':focus-visible'))return
 const action={' ':toggle,k:toggle,arrowleft:()=>jump(-10),arrowright:()=>jump(10),m:()=>$('#sound').click(),f:full,n:()=>$('#next').click(),escape:()=>{if(!aside.hidden)aside.hidden=true;else closeVideo()}}[e.key.toLowerCase()]
 if(action){e.preventDefault();action();wake()}
})
window.addEventListener('pagehide',()=>save())
document.addEventListener('visibilitychange',()=>{if(document.hidden)save()})
tab=history.state?.view||'Home';load()
