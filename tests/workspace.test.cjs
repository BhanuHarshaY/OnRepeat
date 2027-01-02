const test = require('node:test')
const assert = require('node:assert/strict')
const workspace = require('../api/workspace.js')
const library = require('../library')
const { readFileSync } = require('node:fs')
const bundle = require('../src/build.cjs')
const env = { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' }
async function call({ method = 'GET', headers = {}, query = {} } = {}) {
  const res = {
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v
    },
    status(code) {
      this.code = code
      return this
    },
    json(data) {
      this.body = data
      return this
    },
    send(data) {
      this.body = data
      return this
    },
  }
  await workspace({ method, headers, query }, res)
  assert.match(res.headers['Cache-Control'], /no-store/)
  return res
}
test('the sign-in build contains no private catalog and requires public configuration', () => {
  assert.throws(() => bundle({}), /SUPABASE_URL/)
  const result = bundle(env)
  for (const source of [result, readFileSync('public/index.html', 'utf8')]) {
    assert.doesNotMatch(
      source,
      /Torso rotation machine|Leverage_Iso_Row|Assisted pull-up|demo\/movepedia|demo\/robin/,
    )
  }
  const config = require('../vercel.json')
  assert.equal(config.outputDirectory, 'dist')
  const csp = config.headers[0].headers.find((h) => h.key === 'Content-Security-Policy').value
  assert.ok(csp.includes("frame-ancestors 'none'"))
  assert.ok(csp.includes("script-src 'self'"))
  assert.ok(!csp.includes('unsafe-'))
})
test('unverified requests never receive library or media data', async (t) => {
  Object.assign(process.env, env)
  const headers = { authorization: 'Bearer test-session' }
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 401 }))
  assert.equal((await call()).code, 401)
  assert.equal((await call({ method: 'POST', headers })).code, 405)
  assert.equal((await call({ headers: { ...headers, 'sec-fetch-site': 'cross-site' } })).code, 403)
  assert.equal((await call({ headers, query: { image: 'not-a-library-image' } })).code, 404)
  assert.equal((await call({ headers })).code, 401)
  assert.equal((await call({ headers, query: { image: library.demos.lat.loop } })).code, 401)
  for (const result of [null, {}, { id: 'a', email: 'expired@example.test', expires: 1 }]) {
    fetch.mock.mockImplementation(async () => Response.json(result))
    const res = await call({ headers })
    assert.equal(res.code, 401)
    assert.equal(res.body.library, undefined)
  }
  fetch.mock.mockImplementation(async () => {
    throw Error('unavailable')
  })
  assert.equal((await call({ headers })).code, 503)
})
test('workspace uses only the verified database identity and serves known media', async (t) => {
  Object.assign(process.env, env)
  const member = {
    id: 'a',
    email: 'member@example.test',
    guided: false,
    expires: Math.floor(Date.now() / 1000) + 50,
  }
  const headers = { authorization: 'Bearer test-session' }
  t.mock.method(globalThis, 'fetch', async (dest, opt) => {
    assert.equal(dest, env.SUPABASE_URL + '/rest/v1/rpc/onrepeat_identity')
    assert.equal(opt.headers.authorization, headers.authorization)
    assert.equal(opt.headers.apikey, env.SUPABASE_PUBLISHABLE_KEY)
    assert.equal(opt.body, '{}')
    return Response.json(member)
  })
  const result = await call({ headers, query: { id: 'b' } })
  assert.equal(result.code, 200)
  assert.deepEqual(result.body.member, member)
  assert.equal(result.body.library, library)
  assert.deepEqual((await call({ headers, query: { check: '1' } })).body, { member })
  for (const [image, mime] of [
    [library.demos.lat.loop, 'image/webp'],
    [library.demos.lat.still, 'image/jpeg'],
    [library.demos.donkey.loop, 'image/gif'],
    [library.demos.donkey.still, 'image/png'],
  ]) {
    const result = await call({ headers, query: { image } })
    assert.equal(result.headers['Content-Type'], mime)
    assert.deepEqual(result.body, readFileSync('library/' + image))
  }
  for (const image of ['demo/68.png', 'demo/../moves.js', library.demos.warm.note, [library.demos.lat.loop]])
    assert.equal((await call({ headers, query: { image } })).code, 404)
})
