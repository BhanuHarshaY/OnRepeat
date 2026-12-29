'use strict'
function trainingAction(action, v) {
  const s = session(),
    e = current(),
    i = Number(v)
  switch (action) {
    case 'home':
      page = 'home'
      render()
      window.scrollTo(0, 0)
      break
    case 'calendar':
      modal(
        'Workout date',
        `<label>Choose a day<input type="date" min="1000-01-01" max="9999-12-31" id="logDate" value="${day}"></label>${button('openDate', 'Open workout', 'primary')}${button('today', 'Go to today', 'add')}`,
      )
      break
    case 'openDate':
      if ($('#logDate').value && $('#logDate').reportValidity()) selectDay($('#logDate').value)
      break
    case 'profile':
      window.account ? window.account.show() : settings()
      break
    case 'add':
      library()
      break
    case 'newTemplate':
      library('template')
      break
    case 'filter':
      picker.filter = v
      if (v === 'Selected') {
        picker.q = ''
        picker.group = 'All muscles'
        picker.tool = 'All equipment'
      }
      showPicker()
      break
    case 'expand':
      picker.limit += 40
      drawMatches(true)
      break
    case 'pick':
      if (picker.ids.includes(v)) picker.ids = picker.ids.filter((id) => id !== v)
      else picker.ids.push(v)
      drawMatches(true)
      break
    case 'star':
      if (db.stars[v]) delete db.stars[v]
      else db.stars[v] = true
      save()
      drawMatches(true)
      break
    case 'preview':
      details(v)
      break
    case 'backPicker':
      showPicker()
      break
    case 'custom':
      customForm()
      break
    case 'makeCustom': {
      const name = $('#customName').value.trim()
      if (!name) {
        $('#customName').focus()
        break
      }
      const id = uid()
      db.custom[id] = {
        name,
        group: $('#newGroup').value,
        tool: $('#newTool').value,
        mode: $('#newMode').value,
      }
      installCustom(db)
      save()
      picker.ids.push(id)
      trainingAction('filter', 'Selected')
      break
    }
    case 'commitPicks': {
      const items = picker.ids.map((id) => entry(id))
      if (items.length) {
        if (picker.purpose === 'template') nameTemplate(items)
        else appendEntries(items)
      }
      break
    }
    case 'appendReopen':
      s.finished = 0
      appendEntries(pendingItems)
      pendingItems = null
      break
    case 'repeat':
      appendEntries(
        asTemplate(db.days[v].items.filter((x) => x.sets.some((t) => t.done))).map((t) => entry(t.id, t)),
      )
      break
    case 'saveTemplate':
      nameTemplate(s.items)
      break
    case 'storeTemplate': {
      const name = $('#templateName').value.trim()
      if (!name) {
        $('#templateName').focus()
        break
      }
      db.templates[uid()] = { name, items: templateDraft }
      save()
      closeSheet()
      render()
      notify('Template saved. Find it in Home.')
      break
    }
    case 'apply':
      appendEntries(db.templates[v].items.map((t) => entry(t.id, t)))
      break
    case 'discard':
      modal(
        'Delete template?',
        '<p>Remove ' +
          esc(db.templates[v].name) +
          ' from your templates? Logged sessions stay intact.</p>' +
          button('confirmDelete', 'Delete template', 'primary', '', v),
      )
      break
    case 'confirmDelete':
      delete db.templates[v]
      save()
      closeSheet()
      render()
      break
    case 'list':
      editOrder(s)
      break
    case 'moveUp':
    case 'moveDown':
    case 'removeMove':
    case 'confirmRemove': {
      const target = s.items[i]
      if (action === 'removeMove' && (target.edited || target.sets.some((x) => x.done))) {
        modal(
          'Remove exercise?',
          '<p>This removes all sets and notes for ' +
            moves[target.id][0] +
            ' from ' +
            fmt(day) +
            '.</p>' +
            button('confirmRemove', 'Remove exercise', 'primary', '', i) +
            button('list', 'Keep exercise', 'add'),
        )
        break
      }
      s.items.splice(i, 1)
      if (action === 'moveUp' || action === 'moveDown')
        s.items.splice(i + (action === 'moveUp' ? -1 : 1), 0, target)
      s.index = s.items.includes(e) ? s.items.indexOf(e) : Math.min(i, Math.max(0, s.items.length - 1))
      s.modified = true
      save()
      render()
      editOrder(s)
      break
    }
    case 'note':
      configure(e)
      break
    case 'savenote': {
      if (!$('#seconds').reportValidity()) break
      const load = $('#load').value,
        restSeconds = Number($('#seconds').value)
      if (load !== loadFor(e)) {
        const next = { ...e, load }
        if (measure(e) !== measure(next) && e.sets.some((x) => x.done)) {
          modal(
            'Uncheck sets first',
            '<p>Changing between time and repetitions requires unchecked sets.</p>' +
              button('close', 'Back to workout', 'primary'),
          )
          break
        }
        if (
          weighted(next) &&
          weighted(e) &&
          e.sets.some((x) => x.w !== '' && x.done) &&
          !confirm('Change the load type for completed sets? Numeric weights will stay the same.')
        )
          break
        if (!weighted(next) && e.sets.some((x) => x.w !== '')) {
          if (!confirm('Remove entered weights from this exercise?')) break
          e.sets.forEach((x) => (x.w = ''))
        }
      }
      e.note = $('#note').value.trim()
      e.edited = true
      db.prefs[e.id] = { load, restSeconds }
      Object.assign(e, db.prefs[e.id])
      closeSheet()
      save()
      render()
      break
    }
    case 'info':
      setDialog(e, i)
      break
    case 'saveInfo': {
      const inputs = Array.from(sheet.querySelectorAll('input'))
      if (!inputs.every((t) => t.reportValidity())) break
      const x = e.sets[i]
      x.kind = $('#kind').value
      for (const input of inputs) {
        const key = input.id.slice(5)
        if (input.value === '') delete x[key]
        else x[key] = Number(input.value)
      }
      if ($('#distanceUnit')) x.distanceUnit = $('#distanceUnit').value
      e.edited = true
      closeSheet()
      save()
      render()
      break
    }
    default:
      return false
  }
  return true
}

const guided = () => window.account?.guided === true
const loadFor = (e) => e.load || metadata[e.id].mode
const weighted = (e) => !['Bodyweight', 'Minutes', 'Seconds'].includes(loadFor(e))
const measure = (e) =>
  ({ Minutes: 'min', Seconds: 'sec', 'Weight + seconds': 'sec' })[loadFor(e)] ||
  (moves[e.id][4] === '/ side' ? '/ side' : 'reps')
const restFor = (e) => e.restSeconds ?? moves[e.id][5]
const uid = () => 'user_' + crypto.randomUUID()
const options = (values, current) =>
  values.map((v) => `<option${v === current ? ' selected' : ''}>${esc(v)}</option>`).join('')
const loadLabel = (e) =>
  ({ 'Each hand': 'Each hand', 'Per side': 'Per side', Assistance: 'Assist', 'Added weight': 'Added' })[
    loadFor(e)
  ] || 'Weight'
const extraFields = {
  rpe: 'RPE',
  rir: 'RIR',
  distance: 'Distance',
  speed: 'Speed',
  incline: 'Incline %',
  level: 'Resistance',
}
function prepareLog(log) {
  for (const key of ['custom', 'templates', 'stars', 'prefs']) log[key] ??= {}
  installCustom(log)
  return log
}
function validLibrary(log) {
  const validId = (id) =>
    typeof id === 'string' && (builtins.has(id) || (localId(id) && Object.hasOwn(log.custom || {}, id)))
  const dict = (obj, test) =>
    obj === undefined ||
    (!!obj &&
      typeof obj === 'object' &&
      !Array.isArray(obj) &&
      Object.entries(obj).every(([k, v]) => test(k, v)))
  const named = (v) => typeof v.name === 'string' && v.name.length > 0 && v.name.length <= 80
  const validPref = (v) =>
    (v.load === undefined || loads.includes(v.load)) &&
    (v.restSeconds === undefined ||
      (Number.isInteger(v.restSeconds) && v.restSeconds >= 0 && v.restSeconds <= 3600))
  const validSet = (x) =>
    (!x.kind || setKinds.includes(x.kind)) &&
    Object.keys(extraFields).every(
      (k) => x[k] == null || (Number.isFinite(x[k]) && x[k] >= 0 && x[k] <= 9999),
    ) &&
    (!x.distanceUnit || ['mi', 'km'].includes(x.distanceUnit))
  return (
    dict(
      log.custom,
      (id, v) =>
        localId(id) &&
        named(v) &&
        groups.includes(v.group) &&
        equipmentTypes.includes(v.tool) &&
        loads.includes(v.mode),
    ) &&
    dict(log.stars, (id, v) => validId(id) && v === true) &&
    dict(log.prefs, (id, v) => validId(id) && validPref(v)) &&
    dict(
      log.templates,
      (id, v) =>
        localId(id) &&
        named(v) &&
        Array.isArray(v.items) &&
        v.items.length &&
        v.items.every(
          (t) =>
            validId(t.id) &&
            validPref(t) &&
            Array.isArray(t.targets) &&
            t.targets.length &&
            t.targets.length <= 20 &&
            t.targets.every((x) => validSet(x) && Number.isFinite(x.r) && x.r > 0 && x.r <= 9999),
        ),
    ) &&
    Object.values(log.days).every((s) =>
      s.items.every((e) => validId(e.id) && validPref(e) && e.sets.every(validSet)),
    )
  )
}
function entry(id, template) {
  const [, , count, reps] = moves[id],
    pref = template || db.prefs[id] || {}
  const load = pref.load || metadata[id].mode
  const last = weighted({ id, load }) && previous(id, false, load)
  const targets =
    template?.targets ||
    Array.from({ length: count }, () => ({
      r:
        load !== metadata[id].mode
          ? load === 'Minutes'
            ? 10
            : load.includes('seconds') || load === 'Seconds'
              ? 30
              : 10
          : reps,
    }))
  return {
    id,
    load,
    restSeconds: pref.restSeconds ?? moves[id][5],
    unit: last?.unit || db.unit,
    sets: targets.map((t, i) => ({
      w: last ? last.sets[Math.min(i, last.sets.length - 1)].w : '',
      r: t.r,
      kind: t.kind || 'Working',
      done: false,
    })),
    feel: '',
    note: '',
    done: false,
  }
}
function asTemplate(items) {
  return items.map((e) => ({
    id: e.id,
    load: loadFor(e),
    restSeconds: restFor(e),
    targets: e.sets.map((x) => ({ r: x.r || moves[e.id][3], kind: x.kind || 'Working' })),
  }))
}
function extrasFor(x) {
  const unit = x.distanceUnit || 'km'
  return [
    x.kind && x.kind !== 'Working' ? x.kind : '',
    ...Object.entries(extraFields)
      .filter(([k]) => x[k] != null)
      .map(([k, label]) =>
        k === 'distance' ? x[k] + ' ' + unit : k === 'speed' ? x[k] + ' ' + unit + '/h' : label + ' ' + x[k],
      ),
  ]
    .filter(Boolean)
    .join(' · ')
}
function setDialog(e, i) {
  const x = e.sets[i],
    cardio = measure(e) === 'min' || metadata[e.id].group === 'Cardio'
  const field = (k, min, max, step) =>
    `<label>${extraFields[k]}<input type="number" inputmode="decimal" id="info-${k}" value="${x[k] ?? ''}" min="${min}" max="${max}" step="${step}" placeholder="Optional"></label>`
  modal(
    'Set ' + (i + 1),
    `<label>Set type<select id="kind">${options(setKinds, x.kind)}</select></label>
 <div class="twocol">${field('rpe', 1, 10, 0.5)}${field('rir', 0, 10, 1)}</div>
 ${cardio ? `<label>Distance and speed units<select id="distanceUnit">${options(['km', 'mi'], x.distanceUnit || (e.unit === 'lb' ? 'mi' : 'km'))}</select></label><div class="twocol">${['distance', 'speed', 'incline', 'level'].map((k) => field(k, 0, 9999, 0.01)).join('')}</div>` : ''}
 <p>RPE is effort out of 10. RIR is how many more reps you could have done.</p>${button('saveInfo', 'Save set details', 'primary', '', i)}`,
  )
}
function configure(e) {
  const old = historyDates()
    .filter((d) => d < day)
    .map((d) => db.days[d].items.find((x) => x.id === e.id && x.note)?.note)
    .find(Boolean)
  modal(
    'Exercise settings',
    `<label>Track as<select id="load">${options(loads, loadFor(e))}</select></label>
 <label>Rest between sets (seconds)<input type="number" id="seconds" min="0" max="3600" required value="${restFor(e)}"></label>
 <label>Machine settings and notes<textarea id="note" rows="3" maxlength="450" placeholder="Seat 4, back pad 2…">${esc(e.note || old || '')}</textarea></label>
 <p>Load type and rest time become your defaults for this exercise. Set rest to 0 to turn it off.</p>${button('savenote', 'Save settings', 'primary')}`,
  )
}
function templateRows() {
  return Object.entries(db.templates)
    .map(
      ([id, t]) =>
        `<div class="recipe">${button(
          'apply',
          '<span>' +
            esc(t.name) +
            '<small>' +
            t.items.length +
            ' exercises · ' +
            t.items
              .slice(0, 3)
              .map((e) => moves[e.id][0])
              .join(', ') +
            '</small></span>' +
            icon('plus', 18),
          'option',
          '',
          id,
        )}${ico('discard', 'x', 'Delete template', '', id)}</div>`,
    )
    .join('')
}
function repeatButton() {
  const d = historyDates().find((d) => d < day && db.days[d].items.some((e) => e.sets.some((x) => x.done)))
  return d ? button('repeat', icon('history', 17) + 'Repeat ' + fmt(d), 'add', '', d) : ''
}
function dashboard() {
  const s = session(),
    p = plans[s.type],
    start = monday(day)
  const days = Array.from({ length: 7 }, (_, i) => plus(start, i))
  return `<div class="narrow"><div class="session-head"><h1>Training log</h1>${button('calendar', icon('plan', 17) + fmt(day), 'secondary')}</div>
 <section class="panel"><div class="weekstrip">${days.map((d) => button('date', fmt(d, { weekday: 'short' }) + '<b>' + asDate(d).getDate() + '</b>', 'date ' + (day === d ? 'picked ' : '') + (db.days[d]?.finished ? 'recorded' : ''), '', d)).join('')}</div>
 <div class="eyebrow">${weekday(day)} · ${guided() ? 'Guided' : 'Freestyle'}</div><h2>${s.finished ? 'Workout saved' : p[0]}</h2>
 <p>${s.items.length ? countDone(s) + ' of ' + s.items.length + ' exercises complete' : 'Pick exercises as you go or start from a saved template.'}</p>
 ${button('date', (s.finished ? 'Review' : s.items.length ? 'Open' : 'Start') + ' workout' + icon('arrow', 18), 'primary', '', day)}
 <div class="line">${guided() ? button('plan', 'Weekly plan', 'add') : button('add', 'Add exercises', 'add')}${repeatButton()}</div></section>
 <div class="line subsection"><h3>My templates</h3>${button('newTemplate', icon('plus', 16) + 'New', 'add')}</div>
 <section class="panel">${templateRows() || '<p>Save your usual exercises together and reuse them on any day.</p>'}</section></div>`
}
function emptyWorkout() {
  return `<section class="panel narrow summary"><div class="eyebrow">${guided() ? 'Optional workout' : 'Freestyle'}</div><h2>What did you train?</h2><p>Choose several exercises at once or add them between sets.</p>${button('add', icon('plus') + 'Add exercises', 'primary')}<div class="line">${button('newTemplate', 'New template', 'add')}${repeatButton()}</div>${templateRows()}</section>`
}
function editOrder(s) {
  modal(
    'Workout order',
    s.items
      .map(
        (e, i) =>
          `<div class="recipe">${button('jump', moves[e.id][0], 'option', '', i)}${i ? ico('moveUp', 'up', 'Move up', '', i) : ''}${i < s.items.length - 1 ? ico('moveDown', 'down', 'Move down', '', i) : ''}${ico('removeMove', 'x', 'Remove exercise', '', i)}</div>`,
      )
      .join('') +
      button('add', icon('plus', 16) + 'Add exercises', 'add') +
      (s.items.length ? button('saveTemplate', 'Save as template', 'primary') : ''),
  )
}
let picker = null,
  templateDraft = null,
  pendingItems = null
function library(purpose = 'workout') {
  picker = { purpose, ids: [], limit: 40, filter: 'All', group: 'All muscles', tool: 'All equipment', q: '' }
  showPicker()
}
function showPicker() {
  const p = picker
  modal(
    p.purpose === 'template' ? 'New template' : 'Exercise library',
    `<input type="search" id="find" autocomplete="off" placeholder="Search exercises or machines" aria-label="Search exercises" value="${esc(p.q)}">
 <div class="twocol"><select aria-label="Muscle group" id="group">${options(['All muscles', ...groups], p.group)}</select><select aria-label="Equipment" id="tool">${options(['All equipment', ...equipmentTypes], p.tool)}</select></div>
 <div class="tabs">${['All', 'Recent', 'Favorites', 'Selected'].map((f) => button('filter', f, f === p.filter ? 'picked' : '', '', f)).join('')}</div>
 <div class="line"><small id="matches"></small>${button('custom', icon('plus', 15) + 'Custom exercise', 'add')}</div><div id="matchesList"></div><div id="selection"></div>`,
    'picker',
  )
  for (const key of ['find', 'group', 'tool'])
    $('#' + key).oninput = (ev) => {
      p[key === 'find' ? 'q' : key] = ev.target.value
      p.limit = 40
      drawMatches()
    }
  drawMatches()
}
function drawMatches(preserve = false) {
  const p = picker,
    box = $('#matchesList'),
    scroll = box.scrollTop
  const terms = p.q.split(/\s+/).map(normalize).filter(Boolean)
  const recent = [
    ...new Set(
      historyDates().flatMap((d) => db.days[d].items.filter((e) => e.edited || e.done).map((e) => e.id)),
    ),
  ]
  const ids =
    p.filter === 'Recent'
      ? recent
      : p.filter === 'Selected'
        ? p.ids
        : p.filter === 'Favorites'
          ? Object.keys(db.stars)
          : Object.keys(metadata)
  const found = ids.filter((id) => {
    const m = metadata[id]
    return (
      m &&
      (p.group === 'All muscles' || m.group === p.group) &&
      (p.tool === 'All equipment' || m.tool === p.tool) &&
      terms.every((t) => m.search.includes(t))
    )
  })
  if (p.filter === 'All') {
    const score = (id) =>
      terms.length
        ? Number(terms.every((t) => normalize(moves[id][0] + ' ' + metadata[id].aliases).includes(t))) * 10 +
          Number(normalize(moves[id][0]).startsWith(terms.join(''))) * 5
        : Number(db.stars[id] || 0) * 2 + Number(localId(id))
    found.sort((a, b) => score(b) - score(a))
  }
  $('#matches').textContent = found.length + ' exercises'
  box.innerHTML =
    found
      .slice(0, p.limit)
      .map((id) => {
        const pos = p.ids.indexOf(id),
          m = metadata[id],
          star = db.stars[id]
        const thumb = demos[id]
          ? '<img alt="" loading="lazy" src="' + demos[id][0] + '">'
          : hasDrawing(id)
            ? drawing(id, false)
            : anatomy(id)
        return `<div class="match ${pos >= 0 ? 'selected' : ''}">${button('preview', thumb, 'thumb', 'View exercise details', id)}${button('pick', '<span>' + moves[id][0] + '<small>' + esc(m.group) + ' · ' + m.tool + '</small></span><b>' + (pos >= 0 ? pos + 1 : icon('plus', 16)) + '</b>', 'pick', '', id)}${ico('star', 'star', star ? 'Unfavorite' : 'Favorite', star ? 'favorite' : '', id)}</div>`
      })
      .join('') +
    (found.length > p.limit ? button('expand', 'Show more', 'add') : '') +
    (found.length ? '' : '<p>No matches. Try another filter or create your own exercise.</p>')
  box.scrollTop = preserve ? scroll : 0
  $('#selection').innerHTML = button(
    'commitPicks',
    p.purpose === 'template'
      ? 'Name template · ' + p.ids.length
      : 'Add ' + (p.ids.length || 'exercises') + ' to ' + (day === nowDay() ? 'today' : fmt(day)),
    'primary',
  )
  $('#selection button').disabled = !p.ids.length
}
function customForm() {
  modal(
    'Custom exercise',
    `<label>Exercise name<input id="customName" maxlength="80" value="${esc(picker.q)}" placeholder="Machine or movement"></label>
 <label>Muscle group<select id="newGroup">${options(groups, picker.group)}</select></label>
 <label>Equipment<select id="newTool">${options(equipmentTypes, picker.tool)}</select></label>
 <label>Track as<select id="newMode">${options(loads)}</select></label>
 ${button('makeCustom', 'Create and select', 'primary')}${button('backPicker', 'Back to library', 'add')}`,
  )
}
function nameTemplate(items) {
  templateDraft = asTemplate(items)
  modal(
    'Save template',
    `<label>Template name<input id="templateName" placeholder="Push day" maxlength="80"></label><p>${items.map((e) => moves[e.id][0]).join(' · ')}. Saves set targets and rest times. Completed sets stay in your log.</p>${button('storeTemplate', 'Save template', 'primary')}`,
  )
}
function appendEntries(items) {
  const s = session()
  if (s.finished) {
    pendingItems = items
    return modal(
      'Workout already finished',
      '<p>Reopen ' +
        fmt(day) +
        ' to add exercises. Your existing sets will stay in place.</p>' +
        button('appendReopen', 'Reopen and add', 'primary') +
        button('close', 'Cancel', 'add'),
      'reopen-add',
    )
  }
  s.items.push(...items)
  s.modified = true
  closeSheet()
  page = 'today'
  save()
  render()
  notify(items.length + ' added to ' + fmt(day))
}
