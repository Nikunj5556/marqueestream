const {createHash,createHmac}=require('node:crypto')
const {REGION,BUCKET,ACCESS_KEY,SECRET_KEY}=require('./private.cjs')
const enc=s=>encodeURIComponent(s).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase())
function sign(key='',params={},ttl=21600){
 const host=BUCKET+'.s3.'+REGION+'.amazonaws.com', path='/'+key.split('/').map(enc).join('/')
 const now=new Date().toISOString().replace(/[:-]|\.\d{3}/g,''), day=now.slice(0,8)
 const scope=[day,REGION,'s3','aws4_request'], alg='AWS4-HMAC-SHA256'
 const query=Object.entries({...params,'X-Amz-Algorithm':alg,'X-Amz-Credential':[ACCESS_KEY,...scope].join('/'),'X-Amz-Date':now,'X-Amz-Expires':ttl,'X-Amz-SignedHeaders':'host'}).map(([k,v])=>enc(k)+'='+enc(v)).sort().join('&')
 const canonical=['GET',path,query,'host:'+host+'\n','host','UNSIGNED-PAYLOAD'].join('\n')
 const msg=[alg,now,scope.join('/'),createHash('sha256').update(canonical).digest('hex')].join('\n')
 const mac=(k,v)=>createHmac('sha256',k).update(v).digest()
 return 'https://'+host+path+'?'+query+'&X-Amz-Signature='+mac(scope.reduce(mac,'AWS4'+SECRET_KEY),msg).toString('hex')
}
const unxml=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&')
const field=(s,k)=>unxml(s.split('<'+k+'>')[1]?.split('</'+k+'>')[0]||'')
async function list(){
 const files=[]
 let token
 do{
 const url=sign('',{'list-type':2,prefix:'Movies/','encoding-type':'url',...(token?{'continuation-token':token}:{})},300)
 const res=await fetch(url,{signal:AbortSignal.timeout(20000)}), xml=await res.text()
 if(!res.ok||!xml.includes('<ListBucketResult'))throw Error(field(xml,'Code')||'S3 '+res.status)
 for(const [_,block] of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)){
 const key=decodeURIComponent(field(block,'Key').replace(/\+/g,' '))
 if(key.startsWith('Movies/')&&Number(field(block,'Size')))files.push({key,date:field(block,'LastModified'),size:+field(block,'Size')})
 }
 token=field(xml,'NextContinuationToken')
 if(field(xml,'IsTruncated')==='true'&&!token)throw Error('Incomplete listing')
 }while(token)
 return files
}
module.exports={sign,list}
