import test from 'node:test'
import assert from 'node:assert/strict'
import { merge, importMissing } from '../src/log.mjs'
import { openReplica } from '../src/replica.mjs'

const blank = () => ({ days: {}, plans: {}, unit: 'kg', auto: true, updated: 0 })
const local = { ...blank(), days: { '2026-12-21': { note: 'A' } }, updated: 1 }
const remote = { ...blank(), days: { '2026-12-22': { note: 'B' } }, updated: 2 }
const both = { ...remote, days: { ...local.days, ...remote.days } }
const overlap = { ...blank(), days: { '2026-12-21': { note: 'newer' } }, updated: 3 }

test('import is non-destructive and preserves existing account dates', () => {
  const plan = importMissing(overlap, both)
  assert.deepEqual(plan.skipped, ['2026-12-21'])
  assert.deepEqual(plan.added, ['2026-12-22'])
  assert.equal(plan.result.days['2026-12-21'].note, 'newer')
  assert.equal(Object.keys(overlap.days).length, 1)
})
test('independent dates merge. Same date conflicts require a decision', () => {
  assert.deepEqual(merge(blank(), local, remote), { result: both, conflicts: [] })
  assert.deepEqual(merge(blank(), both, overlap).conflicts, ['2026-12-21'])
  assert.equal(merge(blank(), both, overlap, 'local').result.days['2026-12-21'].note, 'A')
})

function device(t) {
  const memory = new Map()
  const d = { online: true, active: true, cloud: null, writes: 0 }
  d.open = () => {
    const obj = openReplica({
      store: { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) },
      slot: 'test',
      repo: {
        async read(revision) {
          return d.cloud?.revision === revision ? null : d.cloud
        },
        async write(revision, log) {
          if (d.interrupt) await d.interrupt()
          if ((d.cloud?.revision || 0) !== revision) return null
          d.writes++
          d.cloud = { revision: revision + 1, log }
          return revision + 1
        },
      },
      ui: { blank, valid: (l) => Boolean(l.days), replace: (l) => (d.display = l), guest: () => local },
      active: () => d.active,
      online: () => d.online,
      onStatus: (value) => (d.status = value),
    })
    t.after(() => obj.stop())
    return obj
  }
  return d
}
test('offline edits survive restart and merge when back online', async (t) => {
  const d = device(t)
  d.online = false
  const first = d.open()
  first.record(local)
  await first.sync()
  first.stop()
  assert.equal(d.writes, 0)
  d.cloud = { revision: 1, log: remote }
  const second = d.open()
  second.start()
  await second.sync()
  assert.deepEqual(d.display, local)
  d.online = true
  await second.sync()
  assert.deepEqual(d.cloud.log, both)
  assert.equal(second.dirty(), false)
})
test('signing in never sends device history without explicit import', async (t) => {
  const d = device(t),
    obj = d.open()
  await obj.sync()
  assert.equal(d.writes, 0)
  obj.importGuest()
  await obj.sync()
  assert.equal(d.writes, 1)
  assert.deepEqual(d.cloud.log.days, local.days)
})
test('stale write detected and conflict stays local until resolved', async (t) => {
  const d = device(t),
    obj = d.open()
  d.interrupt = () => {
    d.cloud = { revision: 1, log: overlap }
    d.interrupt = null
  }
  obj.record(both)
  await obj.sync()
  await obj.sync()
  assert.ok(obj.conflict)
  assert.equal(d.writes, 0)
  obj.choose('local')
  await obj.sync()
  assert.equal(d.cloud.revision, 2)
  assert.deepEqual(d.cloud.log.days, both.days)
})
test('an edit during an upload stays queued', async (t) => {
  const d = device(t),
    obj = d.open()
  d.interrupt = () => {
    obj.record(both)
    d.interrupt = null
  }
  obj.record(local)
  await obj.sync()
  assert.equal(obj.dirty(), true)
  await obj.sync()
  assert.deepEqual(d.cloud.log, both)
})
test('invalid cloud rows and responses after sign-out never replace current log', async (t) => {
  const d = device(t),
    obj = d.open()
  d.cloud = { revision: 1, log: {} }
  await obj.sync()
  assert.equal(d.status, 'Invalid cloud data')
  d.cloud = { revision: 1, log: remote }
  const pending = obj.sync()
  d.active = false
  await pending
  assert.equal(d.display, undefined)
})

test('library edits merge and guest metadata can travel with workouts', () => {
  const a = { ...blank(), stars: { leg: true }, prefs: { leg: { restSeconds: 45 } } }
  const b = { ...blank(), stars: { chest: true }, templates: { routine: { name: 'A' } } }
  const combined = merge(blank(), a, b).result
  assert.deepEqual(combined.stars, { chest: true, leg: true })
  assert.deepEqual(combined.templates, b.templates)
  assert.equal(combined.prefs.leg.restSeconds, 45)
  assert.deepEqual(importMissing(a, b).result, combined)
  assert.deepEqual(merge(combined, { ...combined, stars: {} }, combined).result.stars, {})
})
