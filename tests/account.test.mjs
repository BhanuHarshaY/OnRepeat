import { readFileSync } from 'node:fs'
import library from '../library/index.js'
import { JSDOM } from 'jsdom'
import test from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
import bundle from '../src/build.cjs'
const file = (f) => readFileSync('public/' + f, 'utf8')
const url = 'https://example.supabase.co'
const user = { id: '00000000-0000-4000-8000-000000000001', email: 'sample@example.test' }
const guest = { days: {}, plans: { '2026-12-28': 'strength' }, auto: true, unit: 'kg', updated: 100 }
const response = (data) =>
  new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } })
async function until(fn) {
  for (let i = 0; i < 100; i++) {
    if (fn()) return
    await wait(10)
  }
  assert.fail('Timed out: ' + fn)
}
test('refuses to bundle server credentials', () => {
  assert.throws(
    () => bundle({ SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: 'sb_secret_invalid' }),
    /publishable key/,
  )
})
test('visitors can try an isolated sample, verified members sync and log out', async (t) => {
  const js = bundle({
    SUPABASE_URL: url,
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
    ONREPEAT_GOOGLE_ENABLED: 'true',
  })
  const { window: w } = new JSDOM(file('index.html'), {
    url: 'https://example.org/',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  })
  t.after(() => w.close())
  const $ = (s) => w.document.querySelector(s)
  const click = (s) => {
    assert.ok($(s), s)
    $(s).click()
  }
  w.scrollTo = () => {}
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  Object.assign(w, {
    structuredClone,
    TextEncoder,
    TextDecoder,
    Headers,
    Request,
    Response,
    fetch: mock,
    AbortSignal,
  })
  Object.defineProperty(w, 'crypto', { value: globalThis.crypto })
  w.localStorage.setItem('cadence-v1', JSON.stringify(guest))
  const calls = []
  let row = null,
    authorised = false,
    guided = false
  let verified = 0
  async function mock(target, opts) {
    if (target === '/api/workspace' || target === '/api/workspace?check=1') {
      verified++
      if (!authorised || opts.headers.Authorization !== 'Bearer sample')
        return new Response(null, { status: 401 })
      return response({ member: { ...user, guided, expires: Math.floor(Date.now() / 1000) + 3600 }, library })
    }
    const dest = new URL(target)
    assert.equal(dest.origin, url)
    const method = opts.method || 'GET'
    const data = opts.body ? JSON.parse(opts.body) : null
    calls.push(method + ' ' + dest.pathname)
    switch (dest.pathname) {
      case '/auth/v1/signup':
        assert.equal(data.email, user.email)
        assert.equal(data.password, 'test-password')
        return response(user)
      case '/auth/v1/recover':
        assert.equal(data.email, user.email)
        return response({})
      case '/auth/v1/token':
        authorised = true
        guided = true
        assert.equal(dest.searchParams.get('grant_type'), 'password')
        assert.equal(data.password, 'test-password')
        return response({
          access_token: 'sample',
          refresh_token: 'fixture',
          expires_in: 3600,
          token_type: 'bearer',
          user: { ...user, app_metadata: { onrepeat_guided: true } },
        })
      case '/auth/v1/otp':
        assert.equal(data.email, user.email)
        return response({})
      case '/auth/v1/verify':
        authorised = true
        return response({
          access_token: 'sample',
          refresh_token: 'fixture',
          expires_in: 3600,
          token_type: 'bearer',
          user,
        })
      case '/auth/v1/logout':
        authorised = false
        return response({})
      case '/rest/v1/onrepeat_logs':
        if (method === 'GET')
          return response(row && dest.searchParams.get('revision') !== 'neq.' + row.revision ? [row] : [])
        if (method === 'POST') {
          assert.equal(data.user_id, user.id)
          row = { log: data.log, revision: 1 }
        } else {
          assert.equal(method, 'PATCH')
          assert.equal(dest.searchParams.get('user_id'), 'eq.' + user.id)
          assert.equal(dest.searchParams.get('revision'), 'eq.' + row.revision)
          row = { log: data.log, revision: row.revision + 1 }
        }
        return response([{ revision: row.revision }])
      default:
        throw Error(dest.pathname)
    }
  }
  w.eval(js)
  await until(() => !$('#access h1'))
  assert.equal($('#intro').hidden, false)
  assert.equal($('#entry').hidden, true)
  click('#try-set')
  assert.equal($('#last-check').getAttribute('aria-label'), 'Complete')
  assert.match($('#recall').textContent, /22 kg/)
  click('#try-set')
  assert.match($('#recall').textContent, /20 kg/)
  assert.equal($('#last-check').getAttribute('aria-label'), 'Pending')
  click('#intro-privacy')
  assert.ok($('#sheet').open)
  click('#privacy-close')
  click('.pitch-actions [data-access=signup]')
  assert.ok($('#login'))
  assert.equal($('#intro').hidden, true)
  assert.equal($('#entry').hidden, false)
  click('#back-intro')
  assert.equal($('#account-form'), null)
  assert.equal($('#intro').hidden, false)
  assert.deepEqual(calls, [])
  click('.intro-actions [data-access=login]')
  assert.ok($('#account-form'))
  assert.equal(verified, 0)
  assert.equal($('#app').childElementCount, 0)
  assert.equal($('[data-act=settings]'), null)
  assert.equal($('#gate').hidden, false)
  assert.ok($('#google'))
  click('#signup')
  $('input[name=email]').value = user.email
  $('input[name=password]').value = 'test-password'
  click('#account-form [type=submit]')
  await until(() => $('#account-message')?.textContent.includes('Check your inbox'))
  assert.ok(calls.includes('POST /auth/v1/signup'))
  click('#login')
  click('#forgot')
  click('#account-form [type=submit]')
  await until(() => $('#account-message')?.textContent.includes('Check your inbox'))
  assert.ok(calls.includes('POST /auth/v1/recover'))
  click('#login')
  click('#link')
  $('input[name=email]').value = user.email
  click('#account-form [type=submit]')
  await until(() => $('#account-message')?.textContent.includes('Check your inbox'))
  click('#code-entry')
  $('input[name=token]').value = '123456'
  click('#account-form [type=submit]')
  await until(() => $('#header-status')?.textContent === 'Synced')
  assert.ok(verified > 0)
  assert.equal($('#gate').hidden, true)
  assert.equal($('[data-act=plan]'), null)
  assert.equal(row, null)
  click('[data-act=settings]')
  assert.equal($('[data-act=sync]'), null)
  click('[data-act=auto]')
  click('[data-act=account]')
  assert.equal($('#import-device'), null)
  click('#sync-now')
  await until(() => row?.revision === 1)
  assert.equal(row.log.auto, false)
  assert.deepEqual(row.log.plans, {})
  assert.deepEqual(JSON.parse(w.localStorage.getItem('cadence-v1')), guest)
  click('#logout')
  await until(() => $('#account-form'))
  assert.equal($('#app').childElementCount, 0)
  assert.equal($('#sheet').textContent, '')
  assert.equal(w.sessionStorage.getItem('onrepeat:tab:' + url + ':' + user.id), null)
  assert.ok(calls.includes('POST /auth/v1/logout'))
  $('input[name=email]').value = user.email
  $('input[name=password]').value = 'test-password'
  click('#account-form [type=submit]')
  await until(() => $('#header-status')?.textContent === 'Synced')
  assert.ok($('[data-act=plan]'))
  click('[data-act=settings]')
  assert.match($('[data-act=auto]').textContent, /Off/)
  // A revoked session locks the page before any new data is shown.
  authorised = false
  w.dispatchEvent(new w.Event('online'))
  await until(() => $('#account-form'))
  assert.equal($('#app').textContent, '')
  assert.equal($('nav'), null)
})
