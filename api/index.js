const fs=require('node:fs'),path=require('node:path'),http=require('node:http')
const {list,sign}=require('../s3.cjs'),{build,find}=require('../catalog.cjs')
const map=require('../covers/map.json')
let cache,until=0,pending
async function catalog(force){
 if(!force&&cache&&Date.now()<until)return cache
 if(!pending)pending=list().then(files=>{cache=build(files,map);until=Date.now()+120000;return cache}).finally(()=>pending=null)
 return pending
}
async function handle(req,res){
 const send=(code,data,type='text/plain')=>{res.writeHead(code,{'Content-Type':type});res.end(data)}
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' https://marqueein.s3.ap-south-1.amazonaws.com; media-src 'self' blob: https://marqueein.s3.ap-south-1.amazonaws.com; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
 const pass=process.env.MARQUEE_PASSWORD
 if(!pass&&(process.env.VERCEL||!/^((localhost|127\.0\.0\.1)(:\d+)?)$/i.test(req.headers.host)))return send(403,'Set MARQUEE_PASSWORD to allow remote access.')
 if(pass&&req.headers.authorization!=='Basic '+Buffer.from('marquee:'+pass).toString('base64')){
 res.setHeader('WWW-Authenticate','Basic realm="Marquee"');return send(401,'Sign in to Marquee')
 }
 if(req.method!=='GET'&&req.method!=='HEAD')return send(405,'GET only')
 const u=new URL(req.url,'http://localhost'), p=u.pathname
 function file(name,mime,status=200){send(status,fs.readFileSync(path.join(__dirname,'..',name)),mime)}
 try{
 if(/^\/covers\/\d+\.webp$/.test(p)&&fs.existsSync(path.join(__dirname,'..',p)))return file(p,'image/webp')
 if(p==='/api/library'){
 const all=await catalog(u.searchParams.has('refresh'))
 return send(200,JSON.stringify(all.map(t=>({...t,art:t.image?sign(t.image):t.art}))), 'application/json')
 }
 if(p==='/api/play'){
 const key=u.searchParams.get('key')
 if(!(await catalog()).some(t=>t.items.some(i=>i.key===key)))return send(404,'Unknown video')
 return send(200,JSON.stringify({url:sign(key,{'response-content-disposition':'inline'})}),'application/json')
 }
 if(p==='/style.css'||p==='/app.js')return file('public'+p,p.endsWith('css')?'text/css':'text/javascript')
 if(p==='/favicon.ico')return send(204,'')
 let status=200
 if(!['/','/index.html','/Movies','/Movies/'].includes(p)){
 let id=''
 try{id=decodeURIComponent(p.match(/^\/Movies\/([^/]+)\/?$/)?.[1]||'')}catch{}
 if(!id||!find(await catalog(),id))status=404
 }
 file('public/index.html','text/html; charset=utf-8',status)
 }catch(e){console.warn('Library error:',e.name);send(503,'Library unavailable. Check S3 access and network, then retry.')}
}
module.exports=handle
if(require.main===module){
 const port=Number(process.env.PORT||3000)
 http.createServer(handle).listen(port,process.env.MARQUEE_PASSWORD?'0.0.0.0':'127.0.0.1',()=>console.log('Marquee • http://127.0.0.1:'+port))
}
