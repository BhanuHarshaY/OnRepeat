const fs=require('node:fs'),vm=require('node:vm')
const {moves,photo}=vm.runInNewContext(fs.readFileSync('public/moves.js','utf8')+';({moves,photo})')
const bundled=[]
fs.mkdirSync('public/photos',{recursive:true})
async function get([id,n]){
 const target='photos/'+id+n+'.jpg',file='public/'+target
 try{
 if(!fs.existsSync(file)){
 const resp=await fetch(photo(id,n),{signal:AbortSignal.timeout(8000)})
 if(!resp.ok)throw Error(resp.status)
 const data=Buffer.from(await resp.arrayBuffer())
 if(data[0]!==255||data[1]!==216||data.length>3000000)throw Error('invalid jpg')
 fs.writeFileSync(file,data)
 }
 bundled.push(id+n)
 }catch(e){console.log('Using dynamic photo or diagram for',id,n,e.message)}
}
async function build(){
 require('./src/build.cjs')(process.env)
 let queue=Object.keys(moves).filter(id=>moves[id][1]).flatMap(id=>[[id,0],[id,1]])
 await Promise.all(Array.from({length:8},async()=>{while(queue.length)await get(queue.shift())}))
 fs.writeFileSync('public/config.js','window.cloud=true;window.bundled='+JSON.stringify(bundled.sort()))
 const sw=fs.readFileSync('worker.js','utf8').replace('CACHE_VERSION','onrepeat-'+Date.now()).replace('PHOTO_FILES',JSON.stringify(bundled.map(x=>'photos/'+x+'.jpg')))
 fs.writeFileSync('public/sw.js',sw)
 console.log('Bundled '+bundled.length+' exercise photos')
}
build().then(()=>{
 if(process.env.BLOB_READ_WRITE_TOKEN)require('./smoke.cjs')
}).catch(error=>{console.error(error);process.exitCode=1})
