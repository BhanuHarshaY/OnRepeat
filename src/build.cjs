const {buildSync}=require('esbuild')
module.exports=function bundle(env){
  const url=(env.SUPABASE_URL||'').trim().replace(/\/$/,'')
  const key=(env.SUPABASE_PUBLISHABLE_KEY||env.SUPABASE_ANON_KEY||'').trim()
  if(url||key){
    if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url))throw Error('Set a hosted SUPABASE_URL')
    let anon=false
    try{anon=key.startsWith('eyJ')&&JSON.parse(Buffer.from(key.split('.')[1],'base64url')).role==='anon'}catch{}
    if(!anon&&!/^sb_publishable_[\w-]+$/.test(key))throw Error('Expected a Supabase publishable key. Do not use a secret key.')
  }
  buildSync({entryPoints:['src/account.mjs'],outfile:'public/account.js',bundle:true,minify:true,
    platform:'browser',target:'es2021',define:{PROJECT_URL:JSON.stringify(url),PUBLIC_KEY:JSON.stringify(key)}})
  console.log(url?'Account sync enabled':'No Supabase configuration. Device logging and existing backups remain available.')
}
