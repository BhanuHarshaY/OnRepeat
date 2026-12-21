const {randomBytes,createHash}=require('node:crypto')
const auth='Bearer '+randomBytes(32).toString('hex')
const file='logs/'+createHash('sha256').update(auth).digest('hex')+'.bin'
const api=require('./api/backup.js')
async function call(body){
 const req={body,headers:{authorization:auth,'content-type':'application/json'},method:'POST'}
 let result
 const res={setHeader(){},status(code){this.code=code;return this},json(x){result=x},end(){}}
 await api(req,res)
 if(!result)throw Error('Backup '+body.op+' returned '+res.code)
 return result
}
async function test(){
 const {del}=await import('@vercel/blob')
 let stored=false
 try{
 const sample=randomBytes(80).toString('hex')
 const first=await call({op:'save',data:sample});stored=true
 const check=await call({op:'read'})
 if(!check.etag||check.data!==sample)throw Error('Mismatch')
 const next=await call({op:'save',data:sample+'A',etag:first.etag})
 const reread=await call({op:'read'})
 if(reread.data!==sample+'A'||reread.etag!==next.etag)throw Error('Update mismatch')
 console.log('Verified private backup write, read and conditional update')
 }finally{if(stored)await del(file)}
}
test().catch(e=>console.error('Backup check failed',e.name,e.message.slice(0,90)))
