import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { setImmediate as flush } from 'node:timers/promises'
import { JSDOM } from 'jsdom'
import library from '../library/index.js'
import { mediaLoader } from '../src/media.mjs'

test('each local demonstration pairs a real loop and still with a known exercise', () => {
  const files = new Set()
  for (const [key, demo] of Object.entries(library.demos)) {
    assert.ok(Object.hasOwn(library.moves, key), key)
    assert.equal(demo.still.split('.')[0], demo.loop.split('.')[0])
    files.add(demo.loop)
    files.add(demo.still)
  }
  for (const f of files) {
    const bytes = readFileSync('library/' + f)
    assert.ok(bytes.length > 1000 && bytes.length < 4_000_000, f)
    if (f.endsWith('.webp')) assert.ok(bytes.includes('ANIM') && bytes.includes('ANMF'), f)
    else if (f.endsWith('.gif')) assert.equal(bytes.toString('ascii', 0, 3), 'GIF')
    else if (f.endsWith('.jpg')) assert.equal(bytes.readUInt16BE(0), 0xffd8)
    else assert.equal(bytes.toString('ascii', 1, 4), 'PNG')
  }
  for (const dir of ['movepedia', 'robin']) {
    for (const file of readdirSync('library/demo/' + dir))
      if (!file.startsWith('.')) assert.ok(files.has('demo/' + dir + '/' + file), file)
  }
  assert.match(library.demos.lat.loop, /Wide-Grip_Lat_Pulldown.webp$/)
  assert.match(library.demos.donkey.loop, /lever-donkey-calf-raise.gif$/)
  assert.equal(library.demos.db_One_Handed_Hang, undefined)
  assert.equal(library.demos.rotary, undefined)
})

test('thumbnails load near the viewport and share session URLs until sign-out', async (t) => {
  const { window } = new JSDOM(
    '<div id="matchesList"><img data-media="one"><img data-media="one"><img data-media="two"></div>',
  )
  const root = window.document.querySelector('div')
  const ctrl = new AbortController()
  let watcher
  globalThis.IntersectionObserver = class {
    constructor(cb) {
      watcher = this
      this.cb = cb
    }
    observe() {}
    unobserve() {}
    disconnect() {
      this.stopped = true
    }
  }
  t.after(() => {
    delete globalThis.IntersectionObserver
    window.close()
  })
  const revoke = t.mock.method(URL, 'revokeObjectURL')
  const requested = []
  const render = mediaLoader(
    async (file) => {
      requested.push(file)
      return new Response('data')
    },
    ctrl.signal,
    assert.fail,
  )
  render(root)
  assert.deepEqual(requested, [])
  watcher.cb(
    [...root.children].map((target, i) => ({ target, isIntersecting: i < 2 })),
    watcher,
  )
  await flush()
  assert.deepEqual(requested, ['one'])
  assert.match(root.children[0].src, /^blob:/)
  assert.equal(root.children[0].src, root.children[1].src)
  assert.equal(root.children[2].src, '')
  ctrl.abort()
  assert.ok(watcher.stopped)
  assert.equal(revoke.mock.callCount(), 1)
})

test('a missing loop falls back to its still, and signed-out sessions ignore late results', async () => {
  const { window } = new JSDOM('<div><img data-media="loop" data-still="still"></div>')
  const root = window.document.querySelector('div')
  const ctrl = new AbortController()
  const requested = []
  const render = mediaLoader(
    async (file) => {
      requested.push(file)
      if (file === 'loop') throw Object.assign(new Error(), { status: 404 })
      return new Response('image')
    },
    ctrl.signal,
    assert.fail,
  )
  render(root)
  await flush()
  assert.deepEqual(requested, ['loop', 'still'])
  assert.match(root.firstChild.src, /^blob:/)
  root.innerHTML = '<img data-media="new">'
  render(root)
  ctrl.abort()
  await flush()
  assert.equal(root.firstChild.src, '')
  window.close()
})

test('a rejected session stops media requests before trying a still', async () => {
  const { window } = new JSDOM('<div><img data-media="loop" data-still="still"></div>')
  const ctrl = new AbortController()
  const requested = []
  const render = mediaLoader(
    async (file) => {
      requested.push(file)
      throw Object.assign(new Error(), { status: 401 })
    },
    ctrl.signal,
    () => ctrl.abort(),
  )
  render(window.document.querySelector('div'))
  await flush()
  assert.ok(ctrl.signal.aborted)
  assert.deepEqual(requested, ['loop'])
  window.close()
})
