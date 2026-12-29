import { readFileSync } from 'node:fs'
import { buildSync } from 'esbuild'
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
test('built app uses Supabase SDK for email, explicit import, sync and sign-out with simulated HTTP', async (t) => {
  const js = buildSync({
    entryPoints: ['src/account.mjs'],
    write: false,
    bundle: true,
    minify: true,
    platform: 'browser',
    define: { PROJECT_URL: JSON.stringify(url), PUBLIC_KEY: '"sb_publishable_test"' },
  }).outputFiles[0].text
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
    AbortController,
  })
  Object.defineProperty(w, 'crypto', { value: globalThis.crypto })
  w.localStorage.setItem('cadence-v1', JSON.stringify(guest))
  const calls = []
  let row = null
  async function mock(target, opts) {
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
        return response({
          access_token: 'sample',
          refresh_token: 'fixture',
          expires_in: 3600,
          token_type: 'bearer',
          user,
        })
      case '/auth/v1/logout':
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
  w.eval(
    [
      'moves.js',
      'catalog.js',
      'exercises.js',
      'demos.js',
      'art.js',
      'training.js',
      'config.js',
      'app.js',
      'sync.js',
    ]
      .map((f) => (f === 'config.js' ? 'window.cloud=true;window.bundled=[]' : file(f)))
      .join(';\n'),
  )
  w.eval(js)
  await wait(30)
  click('[data-act=settings]')
  click('[data-act=account]')
  assert.ok($('#google'))
  click('#signup')
  $('input[name=email]').value = user.email
  $('input[name=password]').value = 'test-password'
  click('#account-form button')
  await until(() => $('#account-message')?.textContent.includes('Check your inbox'))
  assert.ok(calls.includes('POST /auth/v1/signup'))
  click('#login')
  click('#forgot')
  click('#account-form button')
  await until(() => $('#account-message')?.textContent.includes('Check your inbox'))
  assert.ok(calls.includes('POST /auth/v1/recover'))
  click('#login')
  click('#link')
  $('input[name=email]').value = user.email
  click('#account-form button')
  await until(() => $('#account-message')?.textContent.includes('Check your inbox'))
  click('#code-entry')
  $('input[name=token]').value = '123456'
  click('#account-form button')
  await until(() => w.account.signedIn && w.account.status === 'Synced')
  assert.equal(w.account.guided, false)
  assert.equal(row, null)
  click('#import-device')
  click('#sync-now')
  await until(() => row?.revision === 1)
  assert.deepEqual(row.log.plans, guest.plans)
  click('[data-act=close]')
  click('[data-act=settings]')
  assert.equal($('[data-act=sync]'), null)
  click('[data-act=auto]')
  click('[data-act=account]')
  click('#sync-now')
  await until(() => row.revision === 2)
  assert.equal(row.log.auto, false)
  assert.deepEqual(JSON.parse(w.localStorage.getItem('cadence-v1')), guest)
  click('#logout')
  await until(() => !w.account.signedIn)
  click('[data-act=settings]')
  assert.ok($('[data-act=sync]'))
  assert.match($('[data-act=auto]').textContent, /On/)
  assert.ok(calls.includes('POST /auth/v1/logout'))
  assert.equal(w.localStorage.getItem('onrepeat:account:' + url + ':' + user.id), null)
  click('[data-act=account]')
  $('input[name=email]').value = user.email
  $('input[name=password]').value = 'test-password'
  click('#account-form button')
  await until(() => w.account.signedIn && w.account.status === 'Synced')
  assert.equal(w.account.guided, true)
  assert.ok($('[data-act=plan]'))
})
