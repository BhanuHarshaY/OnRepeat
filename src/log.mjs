// JSONB can return keys in a different order. Compare values, never key order or device clocks.
function equal(a, b) {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((k) => Object.hasOwn(b, k) && equal(a[k], b[k]))
}
const collections = ['custom', 'stars', 'templates', 'prefs']
export function same(a, b) {
  return (
    collections.every((k) => equal(a[k] || {}, b[k] || {})) &&
    a.unit === b.unit &&
    a.auto === b.auto &&
    equal(a.days, b.days) &&
    equal(a.plans, b.plans)
  )
}
function dates(...logs) {
  return new Set(logs.flatMap((x) => [...Object.keys(x.plans), ...Object.keys(x.days)]))
}
const at = (log, d) => [log.plans[d], log.days[d]]
function copyDate(target, source, d) {
  for (const k of ['plans', 'days']) {
    if (source[k][d] === undefined) delete target[k][d]
    else target[k][d] = structuredClone(source[k][d])
  }
}
// A day's plan, sets and clock are one unit. Never splice sets from different sessions.
export function merge(base, local, remote, choice) {
  const result = structuredClone(remote),
    conflicts = []
  for (const d of dates(base, local, remote)) {
    const b = at(base, d),
      l = at(local, d),
      r = at(remote, d)
    if (equal(l, b) || equal(l, r)) continue
    if (!equal(r, b)) {
      conflicts.push(d)
      if (choice !== 'local') continue
    }
    copyDate(result, local, d)
  }
  for (const group of collections) {
    const old = base[group] || {},
      edits = local[group] || {}
    for (const key of new Set([...Object.keys(old), ...Object.keys(edits)])) {
      if (equal(edits[key], old[key])) continue
      const other = remote[group]?.[key]
      if (!equal(other, old[key]) && !equal(other, edits[key])) {
        conflicts.push(group + ' change')
        if (choice !== 'local') continue
      }
      result[group] ??= {}
      if (edits[key] === undefined) delete result[group][key]
      else result[group][key] = structuredClone(edits[key])
    }
  }
  for (const key of ['unit', 'auto']) if (local[key] !== base[key]) result[key] = local[key]
  result.updated = Math.max(local.updated, remote.updated)
  return { result, conflicts }
}

export function importMissing(account, guest) {
  const result = structuredClone(account),
    added = [],
    skipped = []
  for (const d of dates(guest)) {
    if (account.days[d] || account.plans[d]) {
      if (!equal(at(guest, d), at(account, d))) skipped.push(d)
      continue
    }
    copyDate(result, guest, d)
    added.push(d)
  }
  for (const group of collections) {
    let imported = false
    for (const [id, value] of Object.entries(guest[group] || {})) {
      if (Object.hasOwn(result[group] || {}, id)) continue
      result[group] ??= {}
      result[group][id] = structuredClone(value)
      imported = true
    }
    if (imported) added.push(group)
  }
  if (!account.updated) {
    result.unit = guest.unit
    result.auto = guest.auto
  }
  return { result, added, skipped }
}

// The database increments revision. An insert race or zero updated rows means fetch and merge.
export function repository(client, id) {
  const table = () => client.from('onrepeat_logs')
  return {
    async read(revision) {
      let query = table().select('revision,log').eq('user_id', id)
      if (revision) query = query.neq('revision', revision)
      const { data, error } = await query.maybeSingle()
      if (error) throw error
      return data
    },
    async write(revision, log) {
      const query = revision
        ? table().update({ log }).eq('user_id', id).eq('revision', revision)
        : table().insert({ user_id: id, log })
      const { data, error } = await query.select('revision').maybeSingle()
      if (error?.code === '23505') return null
      if (error) throw error
      return data?.revision ?? null
    },
  }
}
