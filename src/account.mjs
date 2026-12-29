import { createClient } from '@supabase/supabase-js'
import { repository } from './log.mjs'
import { openReplica } from './replica.mjs'

const ui = window.workouts
const $ = (s) => document.querySelector(s)
let user = null,
  replica = null,
  status = 'Sign in',
  client = null,
  started = false
const home = () => location.origin + '/'
function statusChanged(value) {
  const changed = status !== value
  status = value
  for (const el of document.querySelectorAll('#account-status,#sync-state,#header-status'))
    el.textContent = value
  if (changed && ui.accountOpen && user && (value === 'Synced' || value === 'Review changes')) profile()
  if (changed && value === 'Review changes') ui.notify('Sync paused. Review changes in Settings.')
}
function show(mode = 'login', address = '') {
  if (!client) return
  if (user && mode !== 'recover') return profile()
  const labels = {
    login: 'Sign in',
    signup: 'Create account',
    forgot: 'Send reset link',
    recover: 'Save new password',
    link: 'Send sign-in link',
    code: 'Verify code',
  }
  const password = ['login', 'signup', 'recover'].includes(mode)
  ui.modal(
    mode === 'login' ? 'Sign in to OnRepeat' : labels[mode],
    `
    ${['login', 'signup'].includes(mode) ? '<button id="google" class="secondary">Continue with Google</button><div class="divider">or use email</div>' : ''}
    <form id="account-form">
      ${mode === 'recover' ? '' : `<label>Email<input name="email" type="email" value="${ui.esc(address)}" autocomplete="email" placeholder="you@example.com" maxlength="254" required></label>`}
      ${password ? `<label>${mode === 'recover' ? 'New password' : 'Password'}<input name="password" type="password" autocomplete="${mode === 'login' ? 'current' : 'new'}-password" ${mode === 'login' ? '' : 'minlength="8" placeholder="At least 8 characters"'} required></label>` : ''}
      ${mode === 'code' ? '<label>Email code<input name="token" inputmode="numeric" autocomplete="one-time-code" required pattern="[0-9]{6,10}"></label>' : ''}
      <button class="primary" type="submit">${labels[mode]}</button>
    </form>
    <p id="account-message" role="status"></p>
    ${mode === 'login' ? '<button id="signup" class="option blue">Create an account</button><button id="forgot" class="option">Forgot password?</button><button id="link" class="option">Use a sign-in link or email code</button>' : ''}
    ${mode === 'link' ? '<button id="code-entry" class="option">Enter an email code</button>' : ''}
    ${mode !== 'recover' && mode !== 'login' ? '<button id="login" class="add">Back to sign in</button>' : ''}`,
    mode === 'recover' ? 'recovery' : 'account',
  )
  const form = $('#account-form'),
    message = $('#account-message')
  for (const name of ['signup', 'login', 'forgot', 'link', 'code-entry']) {
    const button = $('#' + name)
    if (button)
      button.onclick = () => show(name === 'code-entry' ? 'code' : name, form.elements.email.value.trim())
  }
  if ($('#google'))
    $('#google').onclick = async () => {
      try {
        const { error } = await client.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: home() },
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
    const button = form.querySelector('button')
    button.disabled = true
    message.textContent = 'Please wait…'
    try {
      const { error, data } = await {
        login: () => client.auth.signInWithPassword({ email, password }),
        signup: () => client.auth.signUp({ email, password, options: { emailRedirectTo: home() } }),
        forgot: () => client.auth.resetPasswordForEmail(email, { redirectTo: home() }),
        recover: () => client.auth.updateUser({ password }),
        code: () => client.auth.verifyOtp({ email, token: form.elements.token.value.trim(), type: 'email' }),
        link: () => client.auth.signInWithOtp({ email, options: { emailRedirectTo: home() } }),
      }[mode]()
      if (error) throw error
      if (mode === 'recover') {
        ui.closeSheet()
        ui.notify('Password updated.')
        return
      }
      message.textContent = data?.session
        ? 'Signed in.'
        : 'Check your inbox for the next step. If you already have an account, try signing in.'
      if (form.elements.password) form.elements.password.value = ''
    } catch (error) {
      message.textContent =
        error.status === 429
          ? 'Please wait before trying again.'
          : error.message || 'Could not connect. Try again.'
    } finally {
      button.disabled = false
    }
  }
}
function profile() {
  if (!user || !replica) return
  let plan = null,
    problem = ''
  try {
    plan = replica.importPlan()
  } catch {
    problem = 'The device log could not be read. Export it before making changes.'
  }
  const conflict = replica.conflict
  ui.modal(
    'Account &amp; sync',
    `
    <p class="account-email">${ui.esc(user.email)} · ${window.account.guided ? 'Guided' : 'Freestyle'}</p>
    <div class="line"><b id="sync-state" role="status">${ui.esc(status)}</b>
      ${conflict ? '' : '<button id="sync-now" class="secondary">Sync now</button>'}</div>
    ${
      conflict
        ? `<h3>Two copies changed</h3><p>Choose which version to keep for ${conflict.dates.map(ui.esc).join(', ')}. Other dates merge automatically.</p>
      <button id="export-first" class="option">Export this copy first</button>
      <button id="use-device" class="option">Keep my edits for these changes</button>
      <button id="use-cloud" class="option">Use cloud edits for these changes</button>`
        : ''
    }
    ${problem ? '<p>' + problem + '</p>' : ''}
    ${
      plan?.added.length && replica.ready
        ? `<h3>From this device</h3>
      <p>Copy ${plan.added.length} missing dates or library collections into your account. Your device log stays intact. Dates already in the account are skipped.</p>
      <button class="primary" id="import-device">Import device workouts</button>`
        : ''
    }
    ${plan?.skipped.length ? '<p>Already in your account, so left separate on this device: ' + plan.skipped.map(ui.esc).join(', ') + '.</p>' : ''}
    <p>Account workouts are saved in Supabase. Your original device log and its encrypted backups stay separate.</p>
    <button id="logout" class="option">Sign out on this device</button>`,
    'account',
  )
  if (conflict) {
    $('#export-first').onclick = () => ui.export()
    $('#use-device').onclick = () => {
      replica.choose('local')
      profile()
    }
    $('#use-cloud').onclick = () => {
      replica.choose('remote')
      profile()
    }
  } else $('#sync-now').onclick = () => replica.sync()
  if ($('#import-device'))
    $('#import-device').onclick = () => {
      const count = replica.importGuest()
      if (count) ui.notify('Copied ' + count + ' items. Original log kept.')
      profile()
    }
  $('#logout').onclick = async () => {
    if (replica.dirty() || replica.limited) {
      ui.notify('Sync or export pending changes first.')
      if (
        !confirm(
          'Some changes may only exist on this device. Sign out and leave pending changes here until you sign in again?',
        )
      )
        return
    }
    try {
      const { error } = await client.auth.signOut({ scope: 'local' })
      if (error) throw error
    } catch {
      ui.notify('Sign-out failed. Reconnect and try again.')
    }
  }
}
function switchUser(next) {
  if (started && user?.id === next?.id) {
    user = next
    return
  }
  const previous = replica
  const freshLogin = started || location.hash.includes('access_token=')
  previous?.stop()
  replica = null
  started = true
  user = next
  if (!next) {
    statusChanged('Sign in')
    if (previous) {
      try {
        ui.replace(ui.guest(), true)
      } catch {
        ui.replace(ui.blank(), true)
        ui.notify('Device data unavailable')
      }
    }
    return
  }
  status = 'Connecting…'
  const slot = 'onrepeat:account:' + PROJECT_URL + ':' + next.id
  const current = openReplica({
    store: localStorage,
    slot,
    repo: repository(client, next.id),
    ui,
    onStatus: statusChanged,
    online: () => navigator.onLine !== false,
    active: () => replica === current,
  })
  replica = current
  current.start()
  try {
    if (ui.guest().updated && (freshLogin || !localStorage.getItem(slot))) profile()
    else if (freshLogin) ui.notify('Signed in. Your device log is separate.')
  } catch {
    ui.notify('Check the log stored on this device.')
  }
}
if (PROJECT_URL) {
  window.account = {
    get guided() {
      return user?.app_metadata?.onrepeat_guided === true
    },
    get signedIn() {
      return Boolean(user)
    },
    get owner() {
      return user?.id
    },
    get status() {
      return status
    },
    record(data) {
      return replica?.record(data) ?? false
    },
    show,
  }
  ui.render()
  client = createClient(PROJECT_URL, PUBLIC_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  })
  client.auth.onAuthStateChange((event, session) => {
    // Leave the auth callback before issuing any requests through the same client.
    setTimeout(() => {
      switchUser(session?.user ?? null)
      if (event === 'PASSWORD_RECOVERY' && user) show('recover')
    }, 0)
  })
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) replica?.sync()
  })
  window.addEventListener('online', () => replica?.sync())
  window.addEventListener('offline', () => replica?.sync())
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) replica?.sync()
  })
  setInterval(() => {
    if (!document.hidden && navigator.onLine !== false) replica?.sync()
  }, 60000)
}
