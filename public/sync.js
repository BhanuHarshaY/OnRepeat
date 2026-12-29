'use strict'
;(() => {
  if (!window.cloud || !crypto.subtle) return
  // The original storage key and backup namespace must stay stable for existing recovery codes.
  const slot = 'cadence-backup-v1',
    enc = new TextEncoder()
  let saved = null,
    delay,
    busy = false,
    pendingSave = false,
    status = '',
    conflict = false
  try {
    saved = JSON.parse(localStorage.getItem(slot))
  } catch {}
  const pack = (arr) => {
    let s = ''
    for (let i = 0; i < arr.length; i += 8192) s += String.fromCharCode(...arr.slice(i, i + 8192))
    return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
  }
  const unpack = (s) =>
    Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
  const secret = (code) =>
    crypto.subtle.importKey('raw', unpack(code), 'AES-GCM', false, ['encrypt', 'decrypt'])
  async function api(code, body) {
    const id = await crypto.subtle.digest('SHA-256', enc.encode('cadence-backup:' + code))
    const token = Array.from(new Uint8Array(id), (n) => n.toString(16).padStart(2, '0')).join('')
    const r = await fetch('/api/backup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(18000),
    })
    if (!r.ok) throw Error(String(r.status))
    return r.json()
  }
  function persist() {
    localStorage.setItem(slot, JSON.stringify(saved))
  }
  function feedback(msg) {
    status = msg
    if ($('#cloudStatus')) $('#cloudStatus').textContent = status
  }
  async function send() {
    if (!saved || conflict || window.account?.signedIn) return
    if (busy) {
      pendingSave = true
      return
    }
    busy = true
    feedback('Saving encrypted backup…')
    try {
      const { code, etag } = saved,
        updated = db.updated
      const iv = crypto.getRandomValues(new Uint8Array(12))
      const bytes = enc.encode(JSON.stringify(db))
      const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await secret(code), bytes)
      const r = await api(code, {
        op: 'save',
        data: pack(new Uint8Array([...iv, ...new Uint8Array(cipher)])),
        etag,
      })
      if (saved?.code === code) {
        saved.etag = r.etag
        saved.updated = updated
        saved.at = Date.now()
        persist()
        feedback('Backup saved ' + new Date(saved.at).toLocaleString())
      }
    } catch (error) {
      conflict = error.message === '409'
      feedback(
        conflict
          ? 'A different copy was saved. Export your local log first, then restore the other backup.'
          : 'Saved on this device. Cloud backup pending. Try again when connected.',
      )
      if (conflict) notify('Backup conflict. Your local copy is safe.')
    } finally {
      busy = false
      if (pendingSave) {
        pendingSave = false
        queue()
      }
    }
  }
  function queue() {
    clearTimeout(delay)
    if (!window.account?.signedIn && saved && !conflict) delay = setTimeout(send, 6000)
  }
  window.onWorkoutSave = queue
  window.addEventListener('online', () => {
    if (saved && db.updated !== saved.updated) queue()
  })
  if (saved && db.updated !== saved.updated) queue()
  window.syncUI = () => {
    const date = saved?.at ? new Date(saved.at).toLocaleString() : ''
    modal(
      'Encrypted backup',
      `<p id="cloudStatus">${status || (date ? 'Backup saved ' + date : 'Your log is currently saved on this device.')}</p>
 ${
   saved
     ? `<p>Keep this recovery code somewhere private. It unlocks your workout history on another device. Use one device at a time.</p><input id="code" readonly aria-label="Recovery code" value="${esc(saved.code)}"><button id="copy" class="add">Copy recovery code</button>
 <button class="primary" id="send">Back up now</button><button class="option" id="off">Disconnect this device</button>`
     : `<p>Enable automatic backups to private Vercel storage. The app encrypts your log before upload. Save the recovery code to restore your history later.</p><button id="enable" class="primary">Enable backup</button>`
 }
 <h3>Restore from another device</h3><label>Recovery code<input id="recovery" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" type="password"></label>
 <button class="secondary" id="pull">Find backup</button><p id="readState"></p>`,
      'cloud',
    )
    if (saved) {
      $('#send').onclick = () => send()
      $('#copy').onclick = async () => {
        try {
          await navigator.clipboard.writeText(saved.code)
          feedback('Recovery code copied. Keep it private.')
        } catch {
          $('#code').select()
        }
      }
      $('#off').onclick = () => {
        if (
          !busy &&
          confirm(
            'Keep the recovery code first. Local and cloud copies will remain, and automatic backup will stop.',
          )
        ) {
          saved = null
          localStorage.removeItem(slot)
          conflict = false
          status = ''
          window.syncUI()
        }
      }
    } else
      $('#enable').onclick = () => {
        saved = { code: pack(crypto.getRandomValues(new Uint8Array(32))) }
        persist()
        window.syncUI()
        send()
      }
    $('#pull').onclick = async () => {
      const code = $('#recovery').value.trim(),
        state = $('#readState')
      if (!/^[\w-]{43}$/.test(code)) {
        state.textContent = 'Enter the full recovery code.'
        return
      }
      if (busy) {
        state.textContent = 'Wait for the current backup to finish.'
        return
      }
      state.textContent = 'Looking for backup…'
      try {
        const remote = await api(code, { op: 'read' }),
          buf = unpack(remote.data)
        const bytes = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: buf.slice(0, 12) },
          await secret(code),
          buf.slice(12),
        )
        const data = JSON.parse(new TextDecoder().decode(bytes))
        if (!valid(data)) throw Error()
        if (view !== 'cloud' || window.account?.signedIn) return
        modal(
          'Restore workout log?',
          `<p>This backup has ${Object.keys(data.days).length} days. Restoring replaces local data. Save a copy before continuing.</p>${button('export', 'Export local log', 'add')}<button class="primary" id="accept">Restore and connect</button>`,
        )
        $('#accept').onclick = () => {
          if (window.account?.signedIn) return
          clearTimeout(delay)
          saved = { code, etag: remote.etag, updated: data.updated, at: Date.now() }
          conflict = false
          status = ''
          persist()
          db = prepareLog(data)
          localStorage.setItem(key, JSON.stringify(db))
          selectDay(active() || nowDay())
          notify('Workout log restored')
        }
      } catch {
        state.textContent = 'Could not restore. Check your code and connection.'
      }
    }
  }
})()
