import { createClient } from '@supabase/supabase-js'
import { repository } from './log.mjs'
import { openReplica } from './replica.mjs'
import { validator } from './validation.mjs'
import { createIntro } from './intro.mjs'

const $ = (s) => document.querySelector(s)
const home = location.origin + '/'
let active = null,
  authVersion = 0,
  deadline,
  sessionToken = null,
  recovering = false
let client
const intro = createIntro({ show, privacy })
function lock(clear = false) {
  clearTimeout(deadline)
  const old = active
  active = null
  sessionToken = null
  old?.replica?.stop(clear)
  old?.controller.abort()
  $('#app').hidden = true
  $('#app').replaceChildren()
  $('#gate').hidden = false
  if ($('#sheet').open) $('#sheet').close()
  $('#sheet').replaceChildren()
  document.title = 'Sign in · OnRepeat'
}
function waiting(message, retry = false) {
  intro.form(false)
  $('#access').innerHTML =
    '<h1 id="auth-title">OnRepeat</h1><p role="status"></p>' +
    (retry
      ? '<button id="retry" class="primary">Try again</button><div class="altrow"><button id="leave" class="textlink">Sign out</button></div>'
      : '')
  $('#access p').textContent = message
  if (retry) {
    $('#retry').onclick = () => location.reload()
    $('#leave').onclick = () => logout()
  }
}
function privacy() {
  const sheet = $('#sheet')
  sheet.innerHTML = `<h2>Privacy on OnRepeat</h2>
 <p>Your email identifies your account. Your workout history, templates, preferences and exercise notes sync to Supabase. Other members can’t browse your log.</p>
 <p>The site runs on Vercel. The operator and authorized infrastructure administrators can access stored data. Avoid entering medical details in exercise notes.</p>
 <p>Your browser saves your sign-in session and keeps a temporary workout copy for this tab. Wait for sync and sign out before leaving a shared device. Any files you export stay on your device.</p>
 <button id="privacy-close" class="primary">Close</button>`
  $('#privacy-close').onclick = () => sheet.close()
  sheet.showModal()
}
$('#privacy').onclick = privacy
const googleMark = `<svg width="19" height="19" aria-hidden="true" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.09-1.92 3.27-4.75 3.27-8.1Z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.25 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"/><path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88Z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.57 10.57 0 0 0 12 1a11 11 0 0 0-9.82 6.06L5.84 9.9C6.71 7.3 9.14 5.38 12 5.38Z"/></svg>`
const eye = `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 12C7 3 17 3 22 12 17 21 7 21 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>`
const link = (id, label) => `<button type="button" id="${id}" class="textlink">${label}</button>`
function show(mode = 'login', address = '', notice = '') {
  const login = mode === 'login',
    signup = mode === 'signup',
    recovery = mode === 'recover'
  intro.form(!recovery)
  const password = login || signup || recovery
  const [title, caption, label] = {
    login: ['Welcome back', 'Sign in to your training log.', 'Sign in'],
    signup: ['Create your account', 'Start a private log for your workouts.', 'Create account'],
    forgot: ['Reset your password', 'Enter your email to request a reset link.', 'Send reset link'],
    recover: ['Set a new password', 'Choose a password you don’t use elsewhere.', 'Save password'],
    link: ['Email sign-in', 'We’ll send a sign-in link to your email.', 'Send sign-in link'],
    code: ['Enter your code', 'Use the code from your sign-in email.', 'Verify code'],
  }[mode]
  document.title = label + ' · OnRepeat'
  $('#access').innerHTML = `<h1 id="auth-title">${title}</h1><p>${caption}</p>
 ${(login || signup) && GOOGLE_ENABLED ? '<button class="secondary" id="google">' + googleMark + 'Continue with Google</button><div class="divider">or</div>' : ''}
 <form id="account-form" method="post">
 ${recovery ? '' : '<label>Email<input type="email" autocomplete="email" name="email" required maxlength="254" placeholder="you@example.com"></label>'}
 ${
   password
     ? `<div class="passline"><label for="password">${recovery ? 'New password' : 'Password'}</label>${login ? link('forgot', 'Forgot password?') : ''}</div>
 <div class="passwordwrap"><input type="password" name="password" id="password" required maxlength="128" ${login ? 'autocomplete="current-password" placeholder="Enter your password"' : 'autocomplete="new-password" minlength="12" placeholder="At least 12 characters"'}><button id="reveal" type="button" aria-label="Show password">${eye}</button></div>`
     : ''
 }
 ${mode === 'code' ? '<label>Email code<input name="token" inputmode="numeric" autocomplete="one-time-code" required pattern="[0-9]{6,10}"></label>' : ''}
 <button type="submit" class="primary">${label}</button>
 </form><p id="account-message" role="status"></p>
 ${login ? '<div class="altrow">' + link('link', 'Sign in with an email link') + '</div><div class="switchrow">New to OnRepeat? ' + link('signup', 'Create account') + '</div>' : ''}
 ${mode === 'link' ? '<div class="altrow">' + link('code-entry', 'Enter an email code') + '</div>' : ''}
 ${recovery ? '<div class="altrow">' + link('leave', 'Sign out') + '</div>' : !login ? '<div class="switchrow">' + (signup ? 'Already have an account? ' : '') + link('login', signup ? 'Sign in' : 'Back to sign in') + '</div>' : ''}`
  const form = $('#account-form'),
    message = $('#account-message')
  if (form.elements.email) form.elements.email.value = address
  message.textContent = notice
  $('#access h1').tabIndex = -1
  $('#access h1').focus({ preventScroll: true })
  if ($('#leave')) $('#leave').onclick = () => logout()
  for (const name of ['signup', 'login', 'forgot', 'link', 'code-entry']) {
    const button = $('#' + name)
    if (button)
      button.onclick = () => show(name === 'code-entry' ? 'code' : name, form.elements.email?.value.trim())
  }
  if (password)
    $('#reveal').onclick = () => {
      const field = $('#password')
      field.type = field.type === 'password' ? 'text' : 'password'
      $('#reveal').setAttribute('aria-label', field.type === 'text' ? 'Hide password' : 'Show password')
    }
  if ($('#google'))
    $('#google').onclick = async () => {
      try {
        const { error } = await client.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: home },
        })
        if (error) throw error
      } catch {
        message.textContent = 'Google sign-in unavailable. Try email or check your connection.'
      }
    }
  form.onsubmit = async (event) => {
    event.preventDefault()
    const email = form.elements.email?.value.trim(),
      password = form.elements.password?.value
    const button = form.querySelector('[type=submit]')
    if (button.disabled) return
    button.disabled = true
    message.classList.remove('problem')
    message.textContent = 'Please wait…'
    try {
      const { error, data } = await {
        login: () => client.auth.signInWithPassword({ email, password }),
        signup: () => client.auth.signUp({ email, password, options: { emailRedirectTo: home } }),
        forgot: () => client.auth.resetPasswordForEmail(email, { redirectTo: home }),
        recover: () => client.auth.updateUser({ password }),
        code: () => client.auth.verifyOtp({ email, token: form.elements.token.value.trim(), type: 'email' }),
        link: () =>
          client.auth.signInWithOtp({ email, options: { emailRedirectTo: home, shouldCreateUser: false } }),
      }[mode]()
      if (error) throw error
      if (recovery) {
        await logout('Password saved. Sign in with your new password.')
        return
      }
      message.textContent = data?.session
        ? 'Opening your log…'
        : 'Check your inbox. Open the link in this browser to continue.'
      if (form.elements.password) form.elements.password.value = ''
    } catch (error) {
      message.classList.add('problem')
      message.textContent =
        error.status === 429
          ? 'Too many attempts. Wait a moment before trying again.'
          : mode === 'login'
            ? 'Couldn’t sign in. Check your email and password or confirm your email.'
            : mode === 'code'
              ? 'Check the code or request a new email.'
              : signup
                ? 'Couldn’t create an account. Check your email and use a strong password, or try signing in.'
                : 'Couldn’t complete the request. Check your connection and try again.'
    } finally {
      button.disabled = false
    }
  }
}

function profile(ctx) {
  if (active !== ctx) return
  const { ui, member, replica } = ctx,
    conflict = replica.conflict
  ui.modal(
    'Your account',
    `
 <p class="account-email"></p>
 <div class="line"><b id="sync-state" role="status">${ui.esc(ctx.status)}</b>
 ${conflict ? '' : '<button id="sync-now" class="secondary">Sync now</button>'}</div>
 ${
   conflict
     ? `<h3>Two copies changed</h3><p>Choose which edits to keep for ${conflict.dates.map(ui.esc).join(', ')}. Other dates merge automatically.</p>
 <button id="export-first" class="option">Export this copy first</button>
 <button id="use-device" class="option">Keep my edits</button>
 <button id="use-cloud" class="option">Use cloud edits</button>`
     : ''
 }
 <p>Only your account can open this log in OnRepeat. Wait for sync before closing this tab.</p>
 <button id="preferences" class="option">Workout settings &amp; export</button>
 <button id="logout" class="option">Sign out on this device</button>`,
    'account',
  )
  $('.account-email').textContent = member.email + ' · ' + (member.guided ? 'Guided' : 'Freestyle')
  if (conflict) {
    $('#export-first').onclick = () => ui.export()
    $('#use-device').onclick = () => {
      replica.choose('local')
      profile(ctx)
    }
    $('#use-cloud').onclick = () => {
      replica.choose('remote')
      profile(ctx)
    }
  } else $('#sync-now').onclick = () => replica.sync()
  $('#preferences').onclick = () => ui.settings()
  $('#logout').onclick = async () => {
    if (
      (replica.dirty() || replica.limited) &&
      !confirm(
        'This tab has unsynced edits. Cancel to sync or export first. Sign out and discard unsynced edits?',
      )
    )
      return
    await logout()
  }
}
let signingOut = false
async function logout(notice = '') {
  if (signingOut) return
  signingOut = true
  ++authVersion
  lock(true)
  waiting('Signing out…')
  try {
    const { error } = await client.auth.signOut({ scope: 'local' })
    if (error) throw error
  } catch {
    // The network may be unavailable. Never leave an unlocked account on this device.
    try {
      localStorage.removeItem(authKey)
    } catch {}
    notice = 'Signed out of this page. Reconnect to confirm server sign-out.'
    try {
      sessionStorage.setItem('onrepeat-signout-notice', notice)
    } catch {}
    location.replace(home)
    return
  }
  recovering = false
  signingOut = false
  show('login', '', notice)
}
async function request(token, params = '', signal) {
  const response = await fetch('/api/workspace' + params, {
    headers: { Authorization: 'Bearer ' + token },
    cache: 'no-store',
    redirect: 'error',
    signal,
  })
  if (!response.ok) throw Object.assign(new Error('Unavailable'), { status: response.status })
  return response
}
function images(ctx, root) {
  for (const img of root.querySelectorAll('[data-media]')) {
    const file = img.dataset.media
    if (!ctx.images.has(file)) {
      const result = request(sessionToken, '?image=' + encodeURIComponent(file), ctx.controller.signal)
        .then((response) => response.blob())
        .then((blob) => {
          if (active !== ctx) return
          const url = URL.createObjectURL(blob)
          ctx.controller.signal.addEventListener('abort', () => URL.revokeObjectURL(url), { once: true })
          return url
        })
        .catch((error) => {
          ctx.images.delete(file)
          if (active === ctx && [401, 403].includes(error.status))
            logout('Your session ended. Please sign in again.')
        })
      ctx.images.set(file, result)
    }
    ctx.images.get(file).then((url) => {
      if (url && active === ctx && img.isConnected) img.src = url
    })
  }
}
function open(member, library) {
  const ctx = { member, status: 'Connecting…', controller: new AbortController(), images: new Map() }
  active = ctx
  const account = {
    signedIn: true,
    owner: member.id,
    guided: member.guided === true,
    get status() {
      return ctx.status
    },
    show: () => profile(ctx),
    images: (root) => images(ctx, root),
    record: (data) => active === ctx && ctx.replica.record(data),
  }
  ctx.ui = mountWorkout(library, account, ctx.controller.signal)
  const slot = 'onrepeat:tab:' + PROJECT_URL + ':' + member.id
  ctx.replica = openReplica({
    store: sessionStorage,
    slot,
    repo: repository(client, member.id),
    ui: ctx.ui,
    onStatus: (value) => {
      if (active !== ctx) return
      const changed = ctx.status !== value
      ctx.status = value
      for (const el of document.querySelectorAll('#account-status,#header-status,#sync-state'))
        el.textContent = value
      if (changed && ctx.ui.accountOpen && (value === 'Synced' || value === 'Review changes')) profile(ctx)
      if (changed && value === 'Review changes') ctx.ui.notify('Sync paused. Review changes in Profile.')
    },
    online: () => navigator.onLine !== false,
    active: () => active === ctx,
  })
  ctx.replica.start()
  $('#access').replaceChildren()
  $('#gate').hidden = true
  $('#app').hidden = false
  window.scrollTo(0, 0)
  document.title = 'OnRepeat · Training log'
}
async function verify(session, version) {
  if (version !== authVersion || signingOut || recovering) return
  const token = session?.access_token
  if (!token) {
    lock(true)
    let notice = ''
    try {
      notice = sessionStorage.getItem('onrepeat-signout-notice') || ''
      sessionStorage.removeItem('onrepeat-signout-notice')
    } catch {}
    if (notice) show('login', '', notice)
    else intro.overview()
    return
  }
  const current = active
  if (!current) waiting('Verifying your account…')
  try {
    const response = await request(token, current ? '?check=1' : '', AbortSignal.timeout(15000))
    const { member, library } = await response.json()
    if (version !== authVersion || current !== active) return
    if (!member?.id || member.expires * 1000 <= Date.now()) throw new Error('Session expired')
    if (current && current.member.id !== member.id) {
      lock(true)
      return verify(session, version)
    }
    sessionToken = token
    clearTimeout(deadline)
    deadline = setTimeout(
      () => {
        ++authVersion
        lock()
        waiting('Your session needs to be verified again. Reconnect to continue.', true)
      },
      Math.max(1, member.expires * 1000 - Date.now()),
    )
    if (!current) {
      try {
        open(member, library)
      } catch {
        lock()
        waiting('We couldn’t open your log. Please try again.', true)
      }
    } else {
      current.member = member
      $('#app').hidden = false
      $('#gate').hidden = true
      current.replica.sync()
    }
  } catch (error) {
    if (version !== authVersion) return
    if ([401, 403].includes(error.status)) return logout('Please confirm your email and sign in again.')
    if (current && current === active && current.member.expires * 1000 > Date.now() && !$('#app').hidden) {
      current.replica.sync()
      return
    }
    lock()
    waiting('We couldn’t verify your account. Check your connection and try again.', true)
  }
}
const authKey = 'sb-' + new URL(PROJECT_URL).hostname.split('.')[0] + '-auth-token'
function init() {
  client = createClient(PROJECT_URL, PUBLIC_KEY, {
    auth: {
      storageKey: authKey,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
  })
  client.auth.onAuthStateChange((event, session) => {
    if (signingOut) return
    const version = ++authVersion
    // A visitor may already have opened registration while the SDK initialized.
    if (event === 'INITIAL_SESSION' && !session && !active) {
      if (!$('#account-form') && !$('#sheet').open) void verify(null, version)
      else if ($('#sheet').open) intro.overview()
      return
    }
    if (!session) {
      recovering = false
      lock(true)
    }
    if (event === 'PASSWORD_RECOVERY') {
      recovering = true
      lock()
      show('recover')
      return
    }
    if (active && session?.user?.id !== active.member.id) lock(true)
    // Finish the SDK callback before issuing other requests.
    setTimeout(() => verify(session, version), 0)
  })
  function check() {
    if (!active || document.hidden || signingOut) return
    if (active.member.expires * 1000 <= Date.now()) {
      ++authVersion
      lock()
      waiting('Your session expired. Reconnect to continue.', true)
      return
    }
    const version = ++authVersion
    verify({ access_token: sessionToken }, version)
  }
  window.addEventListener('beforeunload', (event) => {
    if (active?.replica?.dirty()) {
      event.preventDefault()
      event.returnValue = true
    }
  })
  window.addEventListener('pagehide', () => {
    if (!active) return
    $('#app').hidden = true
    active.ui.closeSheet()
    $('#toast').classList.remove('show')
    $('#gate').hidden = false
    waiting('Verifying your account…')
  })
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) check()
  })
  window.addEventListener('online', check)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) check()
  })
  setInterval(check, 60000)
}
try {
  init()
} catch {
  lock()
  waiting('Sign-in is unavailable. Allow browser storage and reload the page.')
}
