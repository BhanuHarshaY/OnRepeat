const zlib=require('zlib'),fs=require('fs')
function num(x){let a=Buffer.alloc(4);a.writeUInt32BE(x>>>0);return a}
function part(name,data){
 const b=Buffer.concat([Buffer.from(name),data]);let crc=-1
 for(let n of b){crc^=n;for(let i=0;i<8;i++)crc=crc&1?(crc>>>1)^0xedb88320:crc>>>1}
 return Buffer.concat([num(data.length),b,num(~crc)])
}
const a=[]
for(let y=0;y<512;y++){
 a.push(0)
 for(let x=0;x<512;x++){const p=x+(y-248)*.46; a.push(...(y>=152&&y<344&&[112,222,332].some(i=>p>=i&&p<i+68)?[255,255,255]:[36,79,243]))}
}
fs.writeFileSync('public/icon.png',Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),part('IHDR',Buffer.concat([num(512),num(512),Buffer.from([8,2,0,0,0])])),part('IDAT',zlib.deflateSync(Buffer.from(a))),part('IEND',Buffer.alloc(0))]))
