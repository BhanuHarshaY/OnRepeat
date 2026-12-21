const {createHash}=require('node:crypto')
const recent=new Map()
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 if(req.method==='GET')return res.status(200).json({configured:Boolean(process.env.BLOB_READ_WRITE_TOKEN)})
 if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return res.status(405).end()
 if(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')return res.status(403).end()
 const auth=req.headers.authorization||''
 if(!/^Bearer [0-9a-f]{64}$/.test(auth))return res.status(401).end()
 const {op,data,etag}=req.body||{}
 if(!['read','save'].includes(op))return res.status(400).end()
 const ip=req.headers['x-forwarded-for']||'unknown',ts=Date.now()
 if(recent.size>3000)recent.clear()
 const hits=(recent.get(ip)||[]).filter(t=>ts-t<60000)
 if(hits.length>=20)return res.status(429).end()
 recent.set(ip,[...hits,ts])
 const file='logs/'+createHash('sha256').update(auth).digest('hex')+'.bin'
 try{
 const {get,put}=await import('@vercel/blob')
 if(op==='read'){
 const result=await get(file,{access:'private',useCache:false})
 if(!result)return res.status(404).end()
 return res.status(200).json({data:await new Response(result.stream).text(),etag:result.blob.etag})
 }
 if(typeof data!=='string'||data.length<50||data.length>800000||!/^[-_0-9a-zA-Z]+$/.test(data))return res.status(400).end()
 if(etag&&(typeof etag!=='string'||etag.length>160||/[\r\n]/.test(etag)))return res.status(400).end()
 const result=await put(file,data,{access:'private',addRandomSuffix:false,allowOverwrite:!!etag,...(etag?{ifMatch:etag}:{}),contentType:'application/octet-stream'})
 if(!result.etag)throw Error('Missing ETag')
 return res.status(200).json({etag:result.etag})
 }catch(err){
 if(/precondition|already exists/i.test(err.name+' '+err.message))return res.status(409).end()
 console.error('Backup failed',err.name)
 return res.status(503).end()
 }
}
