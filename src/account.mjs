import {createClient} from '@supabase/supabase-js'
import {repository} from './log.mjs'
import {openReplica} from './replica.mjs'

const ui=window.workouts
const $=s=>document.querySelector(s)
let user=null,replica=null,status='Sign in',client=null,started=false
const home=()=>location.origin+'/'
function statusChanged(value){
  const changed=status!==value
  status=value
  for(const el of document.querySelectorAll('#account-status,#sync-state'))el.textContent=value
  if(changed && ui.accountOpen && user && (value==='Synced'||value==='Review changes'))profile()
  if(changed&&value==='Review changes')ui.notify('Sync paused. Review changes in Settings.')
}
function show(){
  if(!client)return ui.modal('Account &amp; sync','<p>Account sync has not been configured on this site. You can still log workouts and use encrypted backups.</p>','account')
  if(user)return profile()
  ui.modal('Sign in to OnRepeat',`
    <p>Sign in with the same email on each device. New account workouts sync to Supabase. You choose when to import your device history.</p>
    <form id="account-form">
      <label>Email<input name="email" type="email" autocomplete="email" placeholder="you@example.com" maxlength="254" required></label>
      <button class="primary" type="submit">Email me a sign-in link</button>
    </form>
    <p id="account-message" role="status"></p>
    <button id="code-entry" class="option">Enter an email code</button>`,'account')
  const form=$('#account-form')
  $('#code-entry').onclick=()=>{
    $('#code-entry').remove()
    form.querySelector('button').insertAdjacentHTML('beforebegin','<label>Email code<input name="token" inputmode="numeric" autocomplete="one-time-code" required pattern="[0-9]{6,10}"></label>')
    form.querySelector('button').textContent='Verify code'
  }
  form.onsubmit=async event=>{
    event.preventDefault()
    const email=form.elements.email.value.trim()
    const token=form.elements.token?.value.trim()
    const message=$('#account-message'),button=form.querySelector('button')
    button.disabled=true
    message.textContent=token?'Checking code…':'Sending email…'
    try{
      const {error}=token
        ? await client.auth.verifyOtp({email,token,type:'email'})
        : await client.auth.signInWithOtp({email,options:{emailRedirectTo:home()}})
      if(error)throw error
      message.textContent=token?'Signed in.':'Check your inbox. Open the link on this device or enter the code if your email includes one.'
    }catch(error){
      message.textContent=error.status===429?'Please wait before trying again.':token?'That code could not be verified. Request a new one.':'Email could not be sent. Check the address and connection, then retry.'
    }finally{button.disabled=false}
  }
}
function profile(){
  if(!user||!replica)return
  let plan=null,problem=''
  try{plan=replica.importPlan()}catch{problem='The device log could not be read. Export it before making changes.'}
  const conflict=replica.conflict
  ui.modal('Account &amp; sync',`
    <p class="account-email">${ui.esc(user.email)}</p>
    <div class="line"><b id="sync-state" role="status">${ui.esc(status)}</b>
      ${conflict?'':'<button id="sync-now" class="secondary">Sync now</button>'}</div>
    ${conflict?`<h3>Two copies changed</h3><p>Choose which version to keep for ${conflict.dates.map(ui.esc).join(', ')}. Other dates merge automatically.</p>
      <button id="export-first" class="option">Export this copy first</button>
      <button id="use-device" class="option">Keep my edits for these dates</button>
      <button id="use-cloud" class="option">Use cloud edits for these dates</button>`:''}
    ${problem?'<p>'+problem+'</p>':''}
    ${plan?.added.length&&replica.ready?`<h3>From this device</h3>
      <p>Copy ${plan.added.length} missing dates into your account. Your device log stays intact. Dates already in the account are skipped.</p>
      <button class="primary" id="import-device">Import device workouts</button>`:''}
    ${plan?.skipped.length?'<p>Already in your account, so left separate on this device: '+plan.skipped.map(ui.esc).join(', ')+'.</p>':''}
    <p>Account workouts are saved in Supabase. Your original device log and its encrypted backups stay separate.</p>
    <button id="logout" class="option">Sign out on this device</button>`,'account')
  if(conflict){
    $('#export-first').onclick=()=>ui.export()
    $('#use-device').onclick=()=>{replica.choose('local');profile()}
    $('#use-cloud').onclick=()=>{replica.choose('remote');profile()}
  }else $('#sync-now').onclick=()=>replica.sync()
  if($('#import-device'))$('#import-device').onclick=()=>{
    const count=replica.importGuest()
    if(count)ui.notify('Copied '+count+' dates. Original log kept.')
    profile()
  }
  $('#logout').onclick=async()=>{
    if(replica.dirty()||replica.limited){
      ui.notify('Sync or export pending changes first.')
      if(!confirm('Some changes may only exist on this device. Sign out and leave pending changes here until you sign in again?'))return
    }
    try{
      const {error}=await client.auth.signOut({scope:'local'})
      if(error)throw error
    }catch{ui.notify('Sign-out failed. Reconnect and try again.')}
  }
}
function switchUser(next){
  if(started&&user?.id===next?.id)return
  const previous=replica
  const freshLogin=started||location.hash.includes('access_token=')
  previous?.stop()
  replica=null
  started=true
  user=next
  if(!next){
    statusChanged('Sign in')
    if(previous){
      try{ui.replace(ui.guest(),true)}catch{ui.replace(ui.blank(),true);ui.notify('Device data unavailable')}
    }
    return
  }
  status='Connecting…'
  const slot='onrepeat:account:'+PROJECT_URL+':'+next.id
  const current=openReplica({store:localStorage,slot,repo:repository(client,next.id),ui,
    onStatus:statusChanged,online:()=>navigator.onLine!==false,active:()=>replica===current})
  replica=current
  current.start()
  try{
    if(ui.guest().updated && (freshLogin || !localStorage.getItem(slot)))profile()
    else if(freshLogin)ui.notify('Signed in. Your device log is separate.')
  }catch{ui.notify('Check the log stored on this device.')}
}
if(PROJECT_URL){
  window.account={
    get signedIn(){return Boolean(user)},get owner(){return user?.id},get status(){return status},
    record(data){return replica?.record(data)??false},show
  }
  client=createClient(PROJECT_URL,PUBLIC_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}})
  client.auth.onAuthStateChange((event,session)=>{
    // Leave the auth callback before issuing any requests through the same client.
    setTimeout(()=>switchUser(session?.user??null),0)
  })
  window.addEventListener('pageshow',event=>{if(event.persisted)replica?.sync()})
  window.addEventListener('online',()=>replica?.sync())
  window.addEventListener('offline',()=>replica?.sync())
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)replica?.sync()})
  setInterval(()=>{if(!document.hidden&&navigator.onLine!==false)replica?.sync()},60000)
}
