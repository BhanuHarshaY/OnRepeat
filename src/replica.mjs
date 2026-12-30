import { merge, same } from './log.mjs'

// A single storage write keeps the last accepted revision and any queued edits together.
export function openReplica({ store, slot, repo, ui, onStatus, online, active }) {
  let state = { revision: 0, base: ui.blank(), log: ui.blank() }
  let conflict = null,
    timer,
    busy,
    again = false,
    limited = false,
    broken = false,
    loaded = false,
    serialized = null
  try {
    serialized = store.getItem(slot)
    const cached = JSON.parse(serialized)
    if (cached) {
      if (
        !Number.isSafeInteger(cached.revision) ||
        cached.revision < 0 ||
        !ui.valid(cached.base) ||
        !ui.valid(cached.log)
      )
        throw Error()
      state = cached
    }
  } catch {
    broken = true
  }
  const dirty = () => !same(state.base, state.log)
  function persist() {
    try {
      if (broken) return false
      const next = JSON.stringify(state)
      store.setItem(slot, next)
      serialized = next
      limited = false
    } catch {
      limited = true
    }
    return !limited
  }
  function schedule(ms = 900) {
    clearTimeout(timer)
    if (active()) timer = setTimeout(sync, ms)
  }
  function setStatus(value) {
    if (active()) onStatus(broken ? 'Check local data' : limited ? 'Device storage full' : value)
  }
  function record(data) {
    state.log = data
    const saved = persist()
    setStatus(conflict ? 'Review changes' : online() ? 'Pending' : 'Offline · pending')
    if (!conflict) schedule()
    return saved
  }
  function accept(remote, choice) {
    const { result, conflicts } = merge(state.base, state.log, remote.log, choice)
    if (!ui.valid(result)) {
      setStatus('Invalid merged data')
      return false
    }
    if (conflicts.length && !choice) {
      conflict = { remote, dates: conflicts }
      setStatus('Review changes')
      return false
    }
    const changed = !same(state.log, result)
    state = { revision: remote.revision, base: remote.log, log: result }
    conflict = null
    persist()
    if (changed) ui.replace(result)
    return true
  }
  async function round() {
    if (!active() || broken || conflict) return
    if (!online()) {
      setStatus(dirty() ? 'Offline · pending' : 'Offline')
      return
    }
    if (dirty() || !loaded) setStatus('Syncing…')
    try {
      const remote = await repo.read(state.revision)
      if (!active()) return
      if (remote) {
        if (!ui.valid(remote.log) || !Number.isSafeInteger(remote.revision) || remote.revision < 1) {
          setStatus('Invalid cloud data')
          return
        }
        if (ui.editing) {
          setStatus('Update waiting')
          schedule(2500)
          return
        }
        if (!accept(remote)) return
      }
      loaded = true
      if (dirty()) {
        const snapshot = state.log
        const revision = await repo.write(state.revision, snapshot)
        if (!active()) return
        if (!revision) {
          setStatus('Retrying…')
          schedule(700)
          return
        }
        state.base = snapshot
        state.revision = revision
        persist()
      }
      setStatus(dirty() ? 'Pending' : 'Synced')
      if (dirty()) schedule()
    } catch (error) {
      if (!active()) return
      const config = ['42P01', 'PGRST205', '42501'].includes(error.code)
      setStatus(config ? 'Check database setup' : dirty() ? 'Saved locally · retrying' : 'Sync unavailable')
      schedule(config ? 60000 : 12000)
    }
  }
  function sync() {
    clearTimeout(timer)
    if (busy) {
      again = true
      return busy
    }
    busy = round().finally(() => {
      busy = null
      if (again) {
        again = false
        schedule(100)
      }
    })
    return busy
  }
  return {
    start() {
      ui.replace(state.log, true)
      if (broken) setStatus('Check local data')
      else sync()
    },
    sync,
    record,
    dirty,
    get conflict() {
      return conflict
    },
    get ready() {
      return loaded && !broken && !conflict
    },
    get limited() {
      return limited || broken
    },
    choose(side) {
      if (!conflict || !['local', 'remote'].includes(side)) return
      if (!accept(conflict.remote, side)) return
      setStatus('Pending')
      sync()
    },
    stop(clear = false) {
      clearTimeout(timer)
      // Clear this tab on logout. Preserve queued edits during transient re-verification.
      try {
        if (clear || (!limited && !broken && !dirty() && serialized && store.getItem(slot) === serialized))
          store.removeItem(slot)
      } catch {}
    },
  }
}
