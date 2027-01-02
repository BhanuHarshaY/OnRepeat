'use strict'
document.addEventListener(
  'load',
  (event) => {
    if (event.target.matches?.('.visual img')) event.target.classList.add('loaded')
  },
  { capture: true, signal },
)
const $ = (s) => document.querySelector(s),
  app = $('#app'),
  sheet = $('#sheet')
const valid = validator(library)
const pad = (n) => String(n).padStart(2, '0'),
  ymd = (d) => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
const nowDay = () => ymd(new Date()),
  asDate = (d) => new Date(d + 'T12:00:00'),
  plus = (d, n) => {
    let x = asDate(d)
    x.setDate(x.getDate() + n)
    return ymd(x)
  }
const fmt = (d, options = { month: 'short', day: 'numeric' }) =>
  asDate(d).toLocaleDateString('en-US', options)
const weekday = (d) => fmt(d, { weekday: 'long' }),
  monday = (d) => plus(d, -((asDate(d).getDay() + 6) % 7))
const esc = (s) =>
  String(s ?? '').replace(
    /[<>"'&]/g,
    (x) => ({ '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '&': '&amp;' })[x],
  )
const clock = (ms) => {
  let n = Math.floor(Math.max(0, ms) / 1000)
  return (n >= 3600 ? Math.floor(n / 3600) + ':' : '') + pad(Math.floor(n / 60) % 60) + ':' + pad(n % 60)
}
const blank = () => ({ days: {}, plans: {}, unit: 'kg', auto: true, updated: 0 })
let db = blank(),
  storageOK = true
prepareLog(db)
let day = Object.keys(db.days).find((d) => db.days[d].running) || nowDay(),
  page = 'today',
  weekStart = monday(day),
  view = '',
  msgTimer,
  restId
const feelings = ['Easy', 'Comfortable', 'Challenging', 'Too heavy']
let wake
async function awake() {
  try {
    if (
      !signal.aborted &&
      active() &&
      document.visibilityState === 'visible' &&
      !wake &&
      navigator.wakeLock
    ) {
      wake = await navigator.wakeLock.request('screen')
      if (signal.aborted) {
        await wake.release()
        return
      }
      wake.addEventListener('release', () => (wake = null))
    }
    if ((!active() || signal.aborted) && wake) {
      await wake.release()
      wake = null
    }
  } catch {}
}
function notify(text) {
  if (signal.aborted) return
  let el = $('#toast')
  el.textContent = text
  el.classList.add('show')
  clearTimeout(msgTimer)
  msgTimer = setTimeout(() => el.classList.remove('show'), 2900)
}
function save() {
  if (signal.aborted) return
  db.updated = Date.now()
  storageOK = account.record(snapshot(db))
  if (!storageOK) notify('Device storage is full. Export your workout.')
}
const routine = (d) =>
  db.days[d]?.type || (guided() ? db.plans[d] || week[(asDate(d).getDay() + 6) % 7] : 'custom')
const historyDates = () => Object.keys(db.days).sort().reverse()
function previous(id, comfortable = false, load = metadata[id].mode) {
  for (const d of historyDates()) {
    if (d >= day) continue
    const old = [...db.days[d].items]
      .reverse()
      .find(
        (e) =>
          e.id === id &&
          loadFor(e) === load &&
          e.sets.some((s) => s.done && s.w !== '') &&
          (!comfortable || e.feel === 'Comfortable'),
      )
    if (old) return { d, unit: old.unit, sets: old.sets.filter((s) => s.done && s.w !== ''), feel: old.feel }
  }
}
function session() {
  if (!db.days[day]) {
    const type = routine(day)
    db.days[day] = {
      type,
      items: plans[type][2].map((id) => entry(id)),
      index: 0,
      elapsed: 0,
      running: 0,
      rest: 0,
      finished: 0,
    }
  }
  return db.days[day]
}
const active = () => historyDates().find((d) => db.days[d].running)
const duration = (s) => s.elapsed + (s.running ? Date.now() - s.running : 0)
const current = () => session().items[session().index]
const countDone = (s) => s.items.filter((e) => e.done).length
const touched = (s) =>
  s &&
  (s.modified ||
    s.running ||
    s.elapsed ||
    s.finished ||
    s.items.some((e) => e.done || e.edited || e.note || e.feel || e.sets.some((x) => x.done)))
function button(action, label, cls = '', desc = '', data = '') {
  return `<button type="button" data-act="${action}" data-v="${esc(data)}" class="${cls}" ${desc ? 'aria-label="' + esc(desc) + '" title="' + esc(desc) + '"' : ''}>${label}</button>`
}
const ico = (action, i, title, cls = '', value = '') => button(action, icon(i), 'icon ' + cls, title, value)
const nav = () =>
  `<nav>${[
    ['home', 'Home'],
    ['add', 'Library'],
    ['workout', 'Workout'],
    ['history', 'History'],
    ['profile', 'Profile'],
  ]
    .map(([n, t]) =>
      button(
        n,
        icon(n === 'add' ? 'library' : n === 'workout' ? 'today' : n) + t,
        page === n || (n === 'workout' && page === 'today') ? 'sel' : '',
      ),
    )
    .join('')}</nav>`
function timer(s) {
  return `<div class="timer ${s.running ? 'running' : ''}">${button('timer', icon(s.running ? 'pause' : 'play', 16) + '<b id="clock">' + clock(duration(s)) + '</b> <span>' + (s.running ? 'Pause' : s.elapsed ? 'Resume' : 'Start timer') + '</span>', 'timebtn', s.running ? 'Pause timer' : s.elapsed ? 'Resume timer' : 'Start timer')}${s.running || s.elapsed || s.items.some((e) => e.done || e.sets.some((x) => x.done)) ? button('finish', 'Finish', 'finish') : ''}</div>`
}
function summary(e) {
  const u = measure(e),
    sets = e.sets
  const reps = sets.every((x) => x.r === sets[0].r) ? sets[0].r : 'varied'
  return (u === 'min' ? '' : sets.length + ' × ') + reps + (u === 'reps' ? ' reps' : ' ' + u)
}
function list(s) {
  return `<div class="list">${s.items.map((e, i) => button('jump', `<span class="num">${e.done ? icon('check', 16) : pad(i + 1)}</span><span>${moves[e.id][0]}</span><small>${summary(e)}</small>`, 'row ' + (i === s.index ? 'chosen ' : '') + (e.done ? 'checked' : ''), '', i)).join('')}</div>${button('add', icon('plus', 17) + 'Add exercise', 'add')}`
}
function lastLine(last, u) {
  if (!last) return ''
  return (
    [...new Set(last.sets.map((x) => x.w))].join(' / ') +
    ' ' +
    last.unit +
    ' · ' +
    last.sets.map((x) => x.r).join(', ') +
    ' ' +
    u
  )
}
function card(e, s) {
  const { id, sets, feel } = e,
    [name] = moves[id],
    u = measure(e),
    rest = restFor(e),
    wt = weighted(e),
    prev = wt && previous(id, false, loadFor(e)),
    comf = wt && previous(id, true, loadFor(e))
  const hint = prev
    ? `Last time <b>${lastLine(prev, u)}</b>${prev.feel ? ' · ' + prev.feel : ''}`
    : u === 'min'
      ? 'Duration in minutes'
      : `Target <b>${summary(e)}</b>`
  return `<article id="card">
 <div class="demonstration"><button class="hero" data-act="guide" aria-label="How to do ${name}">
 ${visual(id)}
 <span class="tag">${e.done ? icon('check', 14) + ' Done' : pad(s.index + 1) + ' / ' + pad(s.items.length)}</span>
 <span class="guide">${icon('info', 16)} Technique</span></button>${motionControl(id)}</div>
 <section class="inside"><div class="line"><h2>${button('guide', name)}</h2>${ico('note', 'edit', 'Machine settings and notes', e.note ? 'blue' : '')}</div>
 <div class="hint">${hint}${comf && prev?.d !== comf.d ? '<br>Last comfortable <b>' + lastLine(comf, u) + '</b>' : ''}</div>
 <div class="line tools">${button('note', icon('settings', 15) + loadFor(e) + ' · ' + rest + 's', 'blue')}<small>Tap a set number for details</small></div>
 <div class="sets ${wt ? '' : 'plain'}">
 <div class="set labels"><span>Set</span>${wt ? button('unit', loadLabel(e) + ' (' + e.unit + ') ' + icon('down', 12), '', 'Change weight unit') : ''}<span>${u === 'reps' ? 'Reps' : u === 'min' ? 'Minutes' : u === 'sec' ? 'Seconds' : 'Reps / side'}</span><span>Done</span></div>
 ${sets.map((x, i) => `<div class="set ${x.done ? 'marked' : ''}">${button('info', String(i + 1) + icon('down', 11), 'setnum', 'Edit set ' + (i + 1), i)}${wt ? `<input inputmode="decimal" data-field="w" data-i="${i}" aria-label="Weight for set ${i + 1} in ${e.unit}" placeholder="—" value="${esc(x.w)}">` : ''}<input inputmode="${u === 'min' ? 'decimal' : 'numeric'}" data-field="r" data-i="${i}" aria-label="${u} for set ${i + 1}" value="${esc(x.r)}">${button('set', icon('check', 19), 'tick', 'Set ' + (i + 1) + (x.done ? ' complete, uncheck' : ' done'), i)}</div>${extrasFor(x) ? button('info', extrasFor(x), 'setextra', '', i) : ''}`).join('')}
 </div>
 <div class="line extras">${button('more', icon('plus', 15) + 'Set')}${sets.length > 1 ? button('less', icon('minus', 15) + 'Set') : ''}<span></span>${rest ? button('rest', icon('timer', 15) + clock(rest * 1000) + ' rest') : ''}</div>
 ${u !== 'min' ? `<div class="feel">${feelings.map((f) => button('feel', f, f === feel ? 'picked' : '', '', f)).join('')}</div>` : ''}
 <div class="actions">${ico('prev', 'back', 'Previous exercise', 'secondary')}${button('done', (e.done ? 'Next exercise' : 'Complete') + icon('arrow', 19), 'primary')}${ico('skip', 'skip', 'Skip for now', 'secondary')}</div>
 <div class="gesture">Swipe left to go back &nbsp;·&nbsp; Swipe right to complete</div>
 </section></article>`
}
function workout() {
  const s = session(),
    p = plans[s.type],
    e = current(),
    done = countDone(s)
  return `<div class="session-head"><div><div class="eyebrow">${button('calendar', weekday(day) + ', ' + fmt(day, { month: 'short', day: 'numeric', year: 'numeric' }) + icon('down', 14))}</div>
 <div class="title"><h1>${p[0]}</h1>${guided() ? ico('swap', 'swap', 'Swap workout days') + button('plan', 'Plan', 'planlink') : ''}</div></div>${s.finished ? button('reopen', 'Reopen session', 'secondary') : timer(s)}</div>
 <div id="restbar" hidden></div>
 ${
   s.finished
     ? `<div class="panel summary"><div class="eyebrow">Workout saved</div><h2>${clock(duration(s))} · ${done} exercises</h2>${results(s)}${s.items.length ? button('saveTemplate', 'Save as template', 'add') : ''}${button('history', 'View history', 'primary')}</div>`
     : !s.items.length
       ? emptyWorkout()
       : `
 <div class="workspace">
 <aside><div class="line"><h3>Exercises <span>${done}/${s.items.length}</span></h3>${button('list', 'Edit order', 'blue')}</div>
 <progress class="track" aria-label="Workout completion" max="${s.items.length || 1}" value="${done}"></progress>${list(s)}${button('saveTemplate', 'Save as template', 'add')}
 ${s.type === 'strength' ? '<p class="tip">Warm up at your own pace. Start the session timer whenever you’re ready.</p>' : ''}</aside>
 <div class="deck">
 <div class="mobileline">${button('list', icon('list', 18) + 'Exercises · ' + done + '/' + s.items.length)}${button('add', icon('plus', 16) + 'Add exercise')}</div>
 ${e ? card(e, s) : `<div class="panel summary"><h2>${s.items.length ? 'Session review' : 'No exercises planned'}</h2><p>${s.items.length ? done + ' of ' + s.items.length + ' complete. Return to any exercise or finish now.' : 'Use the timer on its own or add something you feel like doing.'}</p>${button('finish', 'Finish session', 'primary')}${s.items.length ? button('prev', icon('back') + 'Previous exercise', 'add') : ''}${list(s)}</div>`}
 <div class="line deckfoot">${button('list', 'Edit order', 'add')}${button('saveTemplate', 'Save as template', 'add')}${e && !s.running && !s.elapsed && !s.items.some((x) => x.sets.some((t) => t.done)) ? button('finish', 'Finish', 'add') : ''}</div>
 </div></div>`
 }`
}
function results(s) {
  return (
    s.items
      .filter((e) => e.sets.some((x) => x.done))
      .map(
        (e) =>
          `<div class="result"><b>${moves[e.id][0]}</b><div>${e.sets
            .filter((x) => x.done)
            .map(
              (x) =>
                (weighted(e) && x.w !== ''
                  ? x.w +
                    ' ' +
                    e.unit +
                    (loadFor(e) === 'Total weight' ? '' : ' ' + loadFor(e).toLowerCase()) +
                    ' × '
                  : '') +
                x.r +
                ' ' +
                measure(e) +
                (extrasFor(x) ? ' (' + extrasFor(x) + ')' : ''),
            )
            .join(
              ' &nbsp; / &nbsp; ',
            )}${e.feel ? ' · ' + e.feel : ''}</div>${e.note ? '<small>' + esc(e.note) + '</small>' : ''}</div>`,
      )
      .join('') || '<p>Timer only</p>'
  )
}
function plan() {
  let rows = ''
  for (let i = 0; i < 7; i++) {
    const d = plus(weekStart, i),
      s = db.days[d],
      p = plans[routine(d)]
    rows += `<div class="day ${d === nowDay() ? 'thisday' : ''}">${button('date', '<span class="date">' + fmt(d, { weekday: 'short' }) + '<b>' + asDate(d).getDate() + '</b></span><span><b>' + p[0] + '</b><small>' + (s?.finished ? 'Completed · ' + clock(duration(s)) : touched(s) ? 'In progress' : p[1]) + '</small></span>', 'dayname', '', d)}${ico('swap', 'swap', 'Swap ' + fmt(d), '', d)}${ico('choose', 'edit', 'Change ' + fmt(d), '', d)}</div>`
  }
  return `<div class="narrow"><div class="session-head"><h1>Plan</h1>${button('thisweek', 'This week', 'secondary')}</div><div class="panel"><div class="line">${ico('week', 'back', 'Previous week', '', -7)}<h3>${fmt(weekStart)} – ${fmt(plus(weekStart, 6))}</h3>${ico('week', 'next', 'Next week', '', 7)}</div>${rows}</div><p class="tip">Swap two days with the arrows. The pencil changes one day. Unscheduled weeks repeat your usual routine.</p></div>`
}
function logPage() {
  const days = historyDates().filter((d) => touched(db.days[d]))
  return `<div class="narrow"><div class="session-head"><h1>History</h1>${button('export', icon('download', 17) + 'Export', 'secondary')}</div>
 ${
   days
     .map((d) => {
       const s = db.days[d]
       return `<details class="panel"><summary><div class="eyebrow">${weekday(d)}, ${fmt(d, { month: 'short', day: 'numeric', year: 'numeric' })}</div><h3>${plans[s.type][0]}</h3><small>${clock(duration(s))} · ${countDone(s)} exercises · ${s.finished ? 'Complete' : 'In progress'}</small></summary>${results(s)}${button('date', 'View session', 'add', '', d)}${s.items.length ? button('copyTemplate', 'Save as template', 'add', '', d) : ''}</details>`
     })
     .join('') ||
   '<div class="panel summary"><h2>Your log is ready</h2><p>Start a timer or log a set to see your sessions here.</p>' +
     button('today', 'Open today', 'primary') +
     '</div>'
 }</div>`
}
function render() {
  if (signal.aborted) return
  app.innerHTML = `<header><div class="bar">${button('today', '<img src="mark.svg" alt="">OnRepeat', 'brand')}${nav()}<div class="line accounttools">${account ? button('account', account.signedIn ? '<span id="header-status">' + esc(account.status) + '</span>' : 'Sign in', 'blue') : ''}${ico('help', 'info', 'How to use OnRepeat')}${ico('settings', 'settings', 'Settings and backup')}</div></div></header>
 <main>${!storageOK ? '<p class="error">Storage is unavailable. Export your session before closing.</p>' : ''}${active() && day !== active() ? button('date', 'Return to running session · ' + fmt(active()), 'add', '', active()) : ''}${page === 'home' ? dashboard() : page === 'today' ? workout() : page === 'plan' ? plan() : logPage()}</main>`
  tick()
  bindSwipe()
  account.images(app)
}
function tick() {
  const s = db.days[day]
  if (!s || signal.aborted) return
  if ($('#clock')) $('#clock').textContent = clock(duration(s))
  const bar = $('#restbar')
  if (bar) {
    const remains = s.rest - Date.now()
    bar.hidden = !(remains > 0)
    if (!bar.hidden)
      bar.innerHTML =
        'Rest &nbsp; <b>' +
        clock(remains + 999) +
        '</b>' +
        button('longer', '+15 s') +
        button('stoprest', 'End rest')
    if (s.rest && remains <= 0) {
      s.rest = 0
      save()
      navigator.vibrate?.([100, 70, 100])
      notify('Rest complete')
    }
  }
}
const ticker = setInterval(tick, 500)
function modal(title, html, mode = '') {
  if (signal.aborted) return
  view = mode
  sheet.innerHTML =
    '<div class="line"><h2 id="sheet-title">' + title + '</h2>' + ico('close', 'x', 'Close') + '</div>' + html
  if (!sheet.open) sheet.showModal()
  sheet.scrollTop = 0
  account.images(sheet)
}
function closeSheet() {
  sheet.close()
  sheet.innerHTML = ''
  account.images(sheet)
  view = ''
}
function details(preview) {
  const id = preview || current().id,
    demo = demos[id],
    [name, , , , , , focus, tips] = moves[id]
  const old = historyDates()
    .filter((d) => d < day)
    .map((d) => [d, db.days[d].items.find((x) => x.id === id && x.sets.some((t) => t.done))])
    .filter((pair) => pair[1])
    .slice(0, 6)
  modal(
    name,
    `${demo ? `<div class="demonstration technique">${visual(id)}${motionControl(id)}</div>` : ''}
 ${demo?.note ? '<p class="demo-note">' + esc(demo.note) + '</p>' : ''}
 <div class="line focus"><div><div class="eyebrow">Muscles worked</div><h3>${focus}</h3></div>${anatomy(id)}</div>
 <h3>How to do it</h3><ol>${tips
   .split('|')
   .map((t) => '<li>' + esc(t) + '</li>')
   .join('')}</ol>
 ${old.length ? '<h3>Recent sessions</h3>' + old.map(([d, x]) => '<div class="hint">' + fmt(d) + '</div>' + results({ items: [x] })).join('') : ''}
 ${preview ? button('backPicker', 'Back to library', 'primary') : button('close', 'Back to workout', 'primary')}`,
  )
}
function selectDay(d) {
  closeSheet()
  day = d
  const s = db.days[d]
  if (s && !logged(s) && !s.index) s.items = plans[s.type][2].map((id) => entry(id))
  page = 'today'
  render()
  window.scrollTo(0, 0)
}
function startSwap(d) {
  const opts = Array.from({ length: 7 }, (_, i) => plus(d, i + 1))
  modal(
    'Swap ' + fmt(d),
    `<p>Move <b>${plans[routine(d)][0]}</b> to another day and bring that workout here. Your clock stays on its original date.</p>
 <label>Swap with<input type="date" id="swapdate" value="${opts[0]}"></label>${button('doswap', 'Swap days', 'primary', '', d)}<div class="choices">${opts.map((t) => button('doswap', fmt(t, { weekday: 'short', month: 'short', day: 'numeric' }) + '<small>' + plans[routine(t)][0] + '</small>', 'option', '', d + '|' + t)).join('')}</div>`,
  )
}
function logged(s) {
  return (
    s &&
    (s.finished ||
      s.modified ||
      s.items.some((e) => e.done || e.edited || e.feel || e.note || e.sets.some((x) => x.done)))
  )
}
function setPlan(d, p) {
  db.plans[d] = p
  const s = db.days[d]
  if (s) {
    let origin = day
    day = d
    s.type = p
    s.index = 0
    s.items = plans[p][2].map((id) => entry(id))
    s.rest = 0
    day = origin
  }
}
function change(d, p, t) {
  if (!/^\d{4}-\d\d-\d\d$/.test(d) || !plans[p] || t === d) return notify('Pick a different date')
  if (logged(db.days[d]) || (t && logged(db.days[t])))
    return modal(
      'Keep your logs safe',
      '<p>One of these days already has exercise edits or a finished session. Choose an untouched day instead. You can still add exercises to a session in progress.</p>' +
        button('close', 'Close', 'primary'),
    )
  let old = routine(d)
  setPlan(d, p)
  if (t) setPlan(t, old)
  closeSheet()
  save()
  render()
  notify(t ? 'Swapped ' + fmt(d) + ' and ' + fmt(t) : 'Plan updated')
}
// Rendering today's card creates a placeholder. Do not treat it as an edited workout.
function snapshot(source) {
  const data = structuredClone(source)
  for (const [d, s] of Object.entries(data.days)) {
    if (!touched(s) && !s.modified && !s.index && !s.rest) delete data.days[d]
  }
  return data
}
function showHelp() {
  const topics = [
    [
      'library',
      'Find or create an exercise',
      'Filter <b>Library</b> by muscle group or equipment. Tap a thumbnail for instructions or the star to save a favorite. If a machine is missing, choose <b>Custom exercise</b>, fill in the details and tap <b>Create and select</b>. Confirm with <b>Add</b> at the bottom.',
    ],
    [
      'today',
      'Enter weights, reps or time',
      'Check the label above the weight column. For two 15 kg dumbbells tracked as <b>Each hand</b>, enter <b>15</b>. For <b>Assistance</b>, enter the weight the machine takes off. Tap the column heading to switch between kg and lb.',
      'Tap the pencil to change how you track an exercise or record the seat setting. Tap a set number for set type, effort or cardio details such as distance and incline.',
    ],
    [
      'play',
      'View technique or skip ahead',
      'Tap <b>Technique</b> for instructions, muscles worked and a demonstration when available. Use the play or pause button to switch between motion and a still.',
      'Swipe right to complete the exercise or left to go back. To come back later without marking every set done, tap <b>Skip for now</b>. Use <b>Edit order</b> to jump to another exercise or rearrange the list.',
    ],
    [
      'timer',
      'Use workout and rest timers',
      'Tap the clock in <b>Workout</b> to time your session. You can pause it or log sets without starting it.',
      'Checking a set starts a rest countdown when automatic rest is on. Tap the pencil to change rest time for one exercise, or switch off <b>Automatic rest timer</b> in Settings.',
    ],
    [
      'list',
      'Repeat a workout or save a template',
      'On <b>Home</b>, choose <b>Repeat</b> to add exercises with checked sets from your last logged workout to the selected day.',
      'For a routine you use often, tap <b>Save as template</b> in Workout and give it a name. Select it under <b>My templates</b> on Home. You’ll start with fresh, unchecked sets.',
    ],
    [
      'history',
      'Review or correct a workout',
      'Open <b>History</b> and expand a date to see your sets. Choose <b>View session</b>, then <b>Reopen session</b> if you already finished it. Correct the entries, check the sets you did and finish again.',
      'When you repeat a weighted exercise, <b>Last time</b> shows your previous sets for that load type.',
    ],
    [
      'profile',
      'Sync, back up or sign out',
      'Wait for <b>Synced</b> before closing the tab or switching devices. Open <b>Profile</b> to check sync, try <b>Sync now</b> or sign out on this device.',
      'Tap the sliders beside the info button to open <b>Settings</b> and export or restore a backup. The file includes your workout history and notes, so keep it private.',
    ],
  ]
  if (guided()) {
    topics.push([
      'plan',
      'Change your weekly plan',
      'Open <b>Weekly plan</b> on Home. Use the arrows next to a day to swap two workouts or the pencil to choose a different workout for one day.',
    ])
  }
  modal(
    'How to use OnRepeat',
    `<section class="help">
      <ol class="help-steps">
        <li><b>Choose a day.</b> ${
          guided()
            ? 'Open your planned workout from <b>Home</b>. Use <b>Library</b> to add exercises.'
            : 'On <b>Home</b>, check the date. Open <b>Library</b>, select exercises in order and tap <b>Add</b> at the bottom.'
        }</li>
        <li><b>Log each set.</b> In <b>Workout</b>, enter weight and reps or time. Check the box after each set. <b>Complete</b> checks every set and opens the next exercise.</li>
        <li><b>Save the workout.</b> Tap <b>Finish</b>, then <b>Save and finish</b>. Only checked sets count in <b>History</b>.</li>
      </ol>
      ${topics
        .map(
          ([symbol, label, ...paragraphs]) =>
            `<details><summary>${icon(symbol, 18)}<span>${label}</span>${icon('down', 17)}</summary>
          ${paragraphs.map((text) => '<p>' + text + '</p>').join('')}</details>`,
        )
        .join('')}
    </section>`,
    'help',
  )
  for (const topic of sheet.querySelectorAll('.help details')) {
    topic.ontoggle = () => {
      if (topic.open) topic.scrollIntoView?.({ block: 'nearest' })
    }
  }
}
function settings() {
  modal(
    'Settings',
    `<h3>Default weight</h3><div class="feel">${['kg', 'lb'].map((u) => button('default', u, u === db.unit ? 'picked' : '', '', u)).join('')}</div>
 <p>Logged exercises keep their own unit. Tap the weight heading on a card to change it.</p>
 ${button('auto', 'Automatic rest timer <b>' + (db.auto ? 'On' : 'Off') + '</b>', 'option')}
 ${account ? button('account', 'Account &amp; sync <small id="account-status">' + esc(account.status) + '</small>', 'option') : ''}
 <h3>Workout data</h3><p>Workouts sync to your account. Exported files contain your private notes and history. Keep them on a device you trust.</p>
 ${button('export', 'Export backup' + icon('download'), 'option')}${button('import', 'Restore backup' + icon('next'), 'option')}
 <h3>About OnRepeat</h3><p>Exercise data from <a target="_blank" rel="noreferrer" href="https://github.com/yuhonas/free-exercise-db">Free Exercise DB</a>. <a href="https://github.com/BhanuHarshaY/OnRepeat/blob/main/library/CREDITS.md" target="_blank" rel="noreferrer">Image credits and licenses</a>.</p>
 <p class="credits"><a href="https://github.com/HediBannour/free-exercise-db-animations" target="_blank" rel="noreferrer">Movepedia</a>, TalktoFit 3D exercises, human-muscle-rig, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a><br>
 © 2026 Robin Jüngerich · <a href="https://github.com/RobinJue/free-exercise-animations" target="_blank" rel="noreferrer">Exercise Animations</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></p>
 <p>Machines may vary. Stop if a movement hurts or you feel unwell.</p>`,
  )
}
function pause(s) {
  if (s.running) {
    s.elapsed = duration(s)
    s.running = 0
  }
}
function checked(e, x) {
  return (
    Number(x.r) > 0 &&
    Number(x.r) <= 9999 &&
    (!weighted(e) || x.w === '' || (Number(x.w) >= 0 && Number(x.w) <= 9999))
  )
}
function complete(s, e) {
  if (!e) return
  if (!e.sets.every((x) => checked(e, x))) return notify('Check reps or time before saving')
  if (!e.done) {
    e.sets.forEach((x) => (x.done = true))
    e.done = true
    e.edited = true
    if (db.auto && restFor(e) && s.index < s.items.length - 1 && !s.rest)
      s.rest = Date.now() + restFor(e) * 1000
  }
  s.index++
  navigator.vibrate?.(30)
  save()
  render()
}
function handle(action, v) {
  if (action === 'help') return showHelp()
  if (action === 'close') return closeSheet()
  if (action === 'motion') return toggleDemos()
  if (trainingAction(action, v)) return
  if (!guided() && ['plan', 'swap', 'doswap', 'choose', 'chooseplan'].includes(action)) return
  const s = session(),
    e = current(),
    i = Number(v)
  switch (action) {
    case 'workout':
      selectDay(day)
      return
    case 'today':
      selectDay(active() || nowDay())
      return
    case 'plan':
      weekStart = monday(day)
      page = 'plan'
      break
    case 'history':
      page = 'history'
      break
    case 'thisweek':
      weekStart = monday(nowDay())
      break
    case 'week':
      weekStart = plus(weekStart, i)
      break
    case 'date':
      selectDay(v)
      return
    case 'swap':
      return startSwap(v || day)
    case 'doswap': {
      const [a, b] = v.split('|'),
        t = b || $('#swapdate').value
      if (!t || isNaN(asDate(t)) || ymd(asDate(t)) !== t) return notify('Choose a date')
      return change(a, routine(t), t)
    }
    case 'choose':
      return modal(
        'Plan for ' + fmt(v),
        Object.entries(plans)
          .map(([id, p]) =>
            button('chooseplan', p[0] + '<small>' + p[1] + '</small>', 'option', '', v + '|' + id),
          )
          .join(''),
      )
    case 'chooseplan':
      return change(...v.split('|'))
    case 'settings':
      return settings()
    case 'default':
      db.unit = v
      s.items
        .filter((item) => !item.edited && item.sets.every((x) => x.w === ''))
        .forEach((item) => (item.unit = v))
      save()
      render()
      settings()
      return
    case 'auto':
      db.auto = !db.auto
      save()
      settings()
      return
    case 'timer':
      if (s.running) pause(s)
      else if (active()) return notify('Pause the running session first')
      else s.running = Date.now()
      awake()
      break
    case 'finish':
      return modal(
        'Finish session?',
        `<p>${clock(duration(s))} elapsed · ${countDone(s)} of ${s.items.length} exercises complete. Only checked sets count toward your history.</p>${button('end', 'Save and finish', 'primary')}${button('close', 'Keep going', 'add')}`,
      )
    case 'end':
      pause(s)
      s.finished = Date.now()
      s.rest = 0
      closeSheet()
      awake()
      break
    case 'reopen':
      s.finished = 0
      s.index = Math.min(s.index, Math.max(0, s.items.length - 1))
      break
    case 'prev':
      if (s.index === 0) return notify('First exercise')
      s.index--
      break
    case 'skip':
      s.index = Math.min(s.items.length, s.index + 1)
      break
    case 'jump':
      s.index = i
      closeSheet()
      break
    case 'copyTemplate':
      return nameTemplate(db.days[v].items)
    case 'guide':
      return details()
    case 'done':
      return complete(s, e)
    case 'more':
      if (e.sets.length >= 20) return notify('Set limit reached')
      e.sets.push({ r: e.sets.at(-1).r, w: e.sets.at(-1).w, done: false })
      e.done = false
      e.edited = true
      break
    case 'less':
      if (e.sets.length <= 1) return
      if (e.sets.at(-1).done) return notify('Uncheck the last set to remove it')
      e.sets.pop()
      e.edited = true
      break
    case 'feel':
      e.feel = e.feel === v ? '' : v
      e.edited = true
      break
    case 'unit': {
      const u = e.unit === 'kg' ? 'lb' : 'kg'
      const factor = u === 'kg' ? 0.45359237 : 2.20462262
      if (e.sets.some((x) => x.w * factor > 9999)) return notify('Converted weight exceeds 9999')
      e.sets.forEach((x) => {
        if (x.w !== '') x.w = +(x.w * factor).toFixed(2)
      })
      e.unit = u
      e.edited = true
      break
    }
    case 'set': {
      let x = e.sets[i]
      if (!x.done && !checked(e, x)) return notify('Enter a valid rep count or time')
      x.done = !x.done
      e.edited = true
      e.done = e.sets.every((t) => t.done)
      if (x.done && db.auto && restFor(e)) s.rest = Date.now() + restFor(e) * 1000
      if (!x.done) s.rest = 0
      break
    }
    case 'rest':
      s.rest = Date.now() + restFor(e) * 1000
      break
    case 'stoprest':
      s.rest = 0
      break
    case 'longer':
      s.rest += 15000
      break
    case 'export': {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([JSON.stringify(db)], { type: 'application/json' }))
      a.download = 'OnRepeat-' + nowDay() + '.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
      return
    }
    case 'import':
      $('#upload').click()
      return
    case 'restore':
      db = prepareLog(pending)
      pending = null
      closeSheet()
      day = active() || nowDay()
      page = 'today'
      break
    case 'account':
      return account?.show()
    default:
      return
  }
  save()
  render()
}
let pending
$('#upload').onchange = async (ev) => {
  try {
    const owner = account?.owner
    const file = ev.target.files[0]
    if (!file) return
    if (file.size > 5000000) throw Error()
    const data = JSON.parse(await file.text())
    if (signal.aborted || owner !== account?.owner) return
    if (!valid(data)) throw Error()
    pending = data
    modal(
      'Restore backup?',
      '<p>This replaces your account log on all synced devices with ' +
        Object.keys(data.days).length +
        ' days from your file. Export first to keep a copy.</p>' +
        button('export', 'Export current log', 'add') +
        button('restore', 'Replace account log', 'primary'),
    )
  } catch {
    modal('Invalid backup', '<p>Select an unmodified OnRepeat JSON backup.</p>')
  }
  ev.target.value = ''
}
let blockClick = 0
document.addEventListener(
  'click',
  (ev) => {
    const b = ev.target.closest('[data-act]')
    if (!b || (!sheet.contains(b) && !app.contains(b)) || Date.now() < blockClick) return
    handle(b.dataset.act, b.dataset.v || '')
  },
  { signal },
)
document.addEventListener(
  'input',
  (ev) => {
    const t = ev.target,
      field = t.dataset.field
    if (!['r', 'w'].includes(field)) return
    const e = current(),
      i = Number(t.dataset.i),
      x = e.sets[i],
      decimal = field === 'w' || measure(e) === 'min'
    const raw = t.value.replace(',', '.')
    if (!(decimal ? /^\d{0,4}(\.\d{0,2})?$/ : /^\d{0,4}$/).test(raw)) {
      t.value = x[field]
      return
    }
    x[field] = raw === '' || raw === '.' ? '' : Number(raw)
    if (field === 'w' && i === 0)
      e.sets.slice(1).forEach((item, n) => {
        if (!item.done && !item.manual) {
          item.w = x.w
          document.querySelector('[data-field=w][data-i="' + (n + 1) + '"]').value = x.w
        }
      })
    if (field === 'w') x.manual = true
    e.edited = true
    if (x.done && !checked(e, x)) {
      x.done = false
      e.done = false
      t.closest('.set').classList.remove('marked')
    }
    save()
  },
  { signal },
)
document.addEventListener(
  'focusin',
  (ev) => {
    if (ev.target.dataset.field) ev.target.select()
  },
  { signal },
)
function bindSwipe() {
  const card = $('#card')
  if (!card) return
  let start = null
  card.onpointerdown = (ev) => {
    if (
      !ev.isPrimary ||
      ev.button !== 0 ||
      ev.target.closest('input,textarea,.tick,.actions,.extras,.feel,.labels,.icon')
    )
      return
    start = [ev.clientX, ev.clientY, ev.pointerId]
  }
  card.onpointermove = (ev) => {
    if (!start || start[2] !== ev.pointerId) return
    const dx = ev.clientX - start[0],
      dy = ev.clientY - start[1]
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 12) {
      reset()
      return
    }
    if (Math.abs(dx) > 10) {
      card.setPointerCapture(ev.pointerId)
      card.style.transform = 'translateX(' + dx * 0.48 + 'px) rotate(' + dx * 0.012 + 'deg)'
      card.dataset.direction = dx > 0 ? 'right' : 'left'
    }
  }
  function reset() {
    start = null
    card.style.transform = ''
    delete card.dataset.direction
  }
  card.onpointercancel = reset
  card.onpointerup = (ev) => {
    if (!start) return
    const dx = ev.clientX - start[0],
      dy = ev.clientY - start[1]
    reset()
    if (Math.abs(dx) > 12) blockClick = Date.now() + 220
    if (Math.abs(dx) > Math.min(76, card.clientWidth * 0.22) && Math.abs(dx) > Math.abs(dy) * 1.5)
      handle(dx > 0 ? 'done' : 'prev')
  }
}
document.addEventListener(
  'visibilitychange',
  () => {
    if (!document.hidden) {
      tick()
      awake()
    }
  },
  { signal },
)
const ui = {
  blank,
  esc,
  render,
  modal,
  notify,
  closeSheet,
  settings,
  valid(data) {
    try {
      return Boolean(valid(data))
    } catch {
      return false
    }
  },
  get editing() {
    return (
      document.activeElement?.matches('input,textarea') ||
      (sheet.open && !['account', 'settings'].includes(view))
    )
  },
  get accountOpen() {
    return sheet.open && view === 'account'
  },
  export() {
    handle('export')
  },
  replace(log, switching = false) {
    if (switching) {
      closeSheet()
      sheet.innerHTML = ''
      $('#toast').classList.remove('show')
      $('#toast').textContent = ''
      pending = picker = templateDraft = pendingItems = null
      page = 'today'
    }
    db = prepareLog(structuredClone(log))
    storageOK = true
    if (switching || (active() && !db.days[day] && page === 'today')) {
      day = active() || nowDay()
      weekStart = monday(day)
    }
    render()
    awake()
  },
}
signal.addEventListener(
  'abort',
  () => {
    clearInterval(ticker)
    clearTimeout(msgTimer)
    closeSheet()
    $('#upload').onchange = null
    $('#upload').value = ''
    $('#toast').replaceChildren()
    $('#toast').classList.remove('show')
    app.replaceChildren()
    pending = picker = templateDraft = pendingItems = null
    db = blank()
    wake?.release().catch(() => {})
  },
  { once: true },
)
