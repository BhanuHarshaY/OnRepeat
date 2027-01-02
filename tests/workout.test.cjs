const { JSDOM } = require('jsdom'),
  fs = require('fs'),
  assert = require('node:assert/strict')
const data = (f) =>
  f === 'config.js' ? 'window.cloud=true;window.bundled=[]' : fs.readFileSync('public/' + f, 'utf8')
let dom, w, $, click, read, code
function mount(log, guided = true, reducedMotion = false) {
  if (dom) dom.window.close()
  dom = new JSDOM(data('index.html'), { url: 'https://example.org', runScripts: 'outside-only' })
  w = dom.window
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  w.scrollTo = () => {}
  w.matchMedia = (query) => ({ matches: reducedMotion && query === '(prefers-reduced-motion: reduce)' })
  w.structuredClone = structuredClone
  const { workoutSource } = require('../src/build.cjs')
  w.validator = require('../src/validation.mjs').validator
  w.library = structuredClone(require('../library'))
  w.ctx = {
    guided,
    signedIn: true,
    images() {},
    status: 'Synced',
    record(data) {
      w.sessionStorage.setItem('log', JSON.stringify(data))
      return true
    },
  }
  w.eval(
    workoutSource('window.access={session,current,valid,handle,selectDay,db,active,previous}') +
      ';window.workouts=mountWorkout(library,ctx,new AbortController().signal)',
  )
  const initial = log ? JSON.parse(log) : w.workouts.blank()
  assert(w.workouts.valid(initial))
  w.workouts.replace(initial, true)
  $ = (s) => w.document.querySelector(s)
  click = (a, val) => {
    const elem = $('[data-act="' + a + '"]' + (val === undefined ? '' : '[data-v="' + val + '"]'))
    assert(elem, 'missing ' + a)
    elem.click()
  }
  read = () => w.sessionStorage.getItem('log')
}
function input(f, v, i = 0) {
  let t = $('[data-field=' + f + '][data-i="' + i + '"]')
  t.value = v
  t.dispatchEvent(new w.Event('input', { bubbles: true }))
}
mount()
const today = '2026-12-21',
  tom = '2026-12-22'
w.access.selectDay(today)
assert.equal(w.access.session().items.length, 11)
click('timer')
const ts = w.access.session().running
assert(ts)
click('swap')
click('doswap', today + '|' + tom)
assert.equal(w.access.session().type, 'cardio')
assert.equal(w.access.session().running, ts)
click('swap')
click('doswap', today + '|' + tom)
click('add')
click('pick', 'bike')
click('commitPicks')
assert.equal(w.access.session().items.at(-1).id, 'bike')
assert.equal(w.access.session().running, ts)
input('w', '17.5')
assert.equal(w.access.current().sets[1].w, 17.5)
click('feel', 'Comfortable')
click('set', 0)
assert(w.access.session().rest > 0)
click('done')
assert.equal(w.access.current().id, 'chest')
click('prev')
assert.equal(w.access.current().done, true)
click('guide')
assert($('#sheet').textContent.includes('Quads'))
click('close')
mount(read())
assert.equal(w.access.session().running, ts)
assert.equal(w.access.current().sets[0].w, 17.5)
click('timer')
click('finish')
click('end')
assert.equal(w.access.active(), undefined)
w.access.selectDay('2026-12-24')
assert.equal(w.access.current().sets[0].w, 17.5)
input('w', '20')
click('feel', 'Challenging')
click('done')
w.access.selectDay('2026-12-28')
assert.equal(w.access.current().sets[0].w, 20)
assert($('.hint').textContent.includes('17.5'))
click('plan')
click('history')
assert($('#app main').textContent.includes('17.5'))
assert(w.access.valid(JSON.parse(read())))
w.access.selectDay('2026-12-28')
for (let i = 0; i < 11; i++) {
  click('guide')
  click('close')
  click('done')
}
assert.equal(w.access.session().index, 11)
click('prev')
assert.equal(w.access.current().id, 'bird')
mount()
w.access.selectDay(today)
let card = $('#card')
function swipe(start, end) {
  let el = $('#card'),
    ev = { isPrimary: true, button: 0, clientX: start, clientY: 55, target: $('.hero'), pointerId: 1 }
  el.onpointerdown(ev)
  el.onpointerup({ ...ev, clientX: end })
}
swipe(100, 300)
assert.equal(w.access.current().id, 'chest')
swipe(300, 100)
assert.equal(w.access.current().id, 'leg')
console.log('All workout, clock, swap, restore, navigation and history checks passed.')
w.close()

mount(null, false)
w.access.selectDay(today)
assert.equal(w.access.session().items.length, 0)
assert.equal($('[data-act=plan]'), null)
click('add')
function search(term) {
  const field = $('#find')
  field.value = term
  field.dispatchEvent(new w.Event('input'))
}
search('torso rotation')
click('pick', 'rotary')
click('star', 'rotary')
search('hammer strength pull up')
click('pick', 'assistPull')
click('pick', 'isoPull')
click('filter', 'Selected')
assert.equal(w.document.querySelectorAll('.match').length, 3)
click('commitPicks')
assert.equal(w.access.current().id, 'rotary')
assert.match($('.labels').textContent, /Reps \/ side/)
input('w', '15')
click('info', 0)
$('#kind').value = 'Warm-up'
$('#info-rpe').value = '7.5'
$('#info-rir').value = '2'
click('saveInfo', 0)
click('note')
$('#note').value = 'Pad 3'
$('#seconds').value = '45'
click('savenote')
click('set', 0)
assert.ok(w.access.session().rest - Date.now() > 43000)
click('done')
assert.equal(w.access.current().load, 'Assistance')
click('unit')
input('w', '45')
click('done')
assert.equal(w.access.current().load, 'Per side')
click('add')
click('custom')
$('#customName').value = '<b>My gym press</b>'
click('makeCustom')
click('commitPicks')
assert.equal(w.access.session().items.length, 4)
click('list')
click('moveUp', 3)
click('jump', 2)
assert.equal($('h2 button').textContent, '<b>My gym press</b>')
assert.equal($('h2 button b'), null)
click('saveTemplate')
$('#templateName').value = 'Pull'
click('storeTemplate')
click('finish')
click('end')
assert.match($('#app main').textContent, /RPE 7.5 · RIR 2/)
assert.match($('#app main').textContent, /45 lb assistance/)
const saved = read()
assert(w.access.valid(JSON.parse(saved)))
const bad = JSON.parse(saved)
delete bad.custom
assert(!w.access.valid(bad))
for (const [field, value] of [
  ['kind', 'invalid value'],
  ['r', 'ten'],
  ['w', -10],
  ['done', 'yes'],
  ['unknown', true],
]) {
  const copy = JSON.parse(saved)
  copy.days[today].items[0].sets[0][field] = value
  assert.equal(w.access.valid(copy), false, field)
}
const invalid = JSON.parse(saved)
invalid.days[today].items[0].id = 'constructor'
assert.equal(w.access.valid(invalid), false)

mount(saved, false)
w.access.selectDay(tom)
assert.equal(w.access.session().items.length, 0)
click('apply')
assert.equal(w.access.session().items.length, 4)
assert.equal(w.access.current().restSeconds, 45)
assert.equal(w.access.current().sets[0].w, 15)
assert.equal(w.access.current().sets[0].kind, 'Warm-up')
assert.equal(w.access.current().sets[0].rpe, undefined)
assert.equal(w.access.current().sets[0].done, false)
click('add')
click('filter', 'Favorites')
click('pick', 'rotary')
click('commitPicks')
assert.equal(w.access.session().items.length, 5)
w.workouts.replace(w.workouts.blank(), true)
click('add')
search('my gym press')
assert.equal($('.match'), null)
click('close')
click('add')
click('pick', 'bike')
click('commitPicks')
click('info', 0)
$('#info-distance').value = '4.5'
$('#distanceUnit').value = 'mi'
click('saveInfo', 0)
click('done')
assert(w.access.valid(JSON.parse(read())))
assert.equal(w.access.session().items[0].sets[0].distance, 4.5)
console.log(
  'Freestyle, custom exercise, machine loads, set details, template replay and account isolation passed.',
)
w.close()

mount()
w.access.selectDay(today)
const beforeMotion = read()
assert.equal($('.hero img').dataset.media, w.library.demos.leg.loop)
click('motion')
assert.equal($('.hero img').dataset.media, w.library.demos.leg.still)
click('guide')
assert.equal($('#sheet .technique img').dataset.media, w.library.demos.leg.still)
$('#sheet .motion').click()
assert.equal($('#sheet .technique img').dataset.media, w.library.demos.leg.loop)
assert.equal($('.hero img').dataset.media, w.library.demos.leg.loop)
assert.equal(read(), beforeMotion)
click('close')
click('add')
assert($('.thumb img'))
for (const img of w.document.querySelectorAll('.thumb img')) assert.match(img.dataset.media, /\.(png|jpg)$/)
click('preview', 'warm')
assert.match($('#sheet .demo-note').textContent, /incline/)
click('backPicker')
search('torso rotation machine')
click('preview', 'rotary')
assert.equal($('#sheet .motion'), null)
assert($('#sheet .focus svg'))
w.close()

mount(null, true, true)
w.access.selectDay(today)
assert.equal($('.hero img').dataset.media, w.library.demos.leg.still)
assert.equal($('.motion').getAttribute('aria-label'), 'Play demonstration')
click('motion')
assert.equal($('.hero img').dataset.media, w.library.demos.leg.loop)
w.close()

for (const guided of [false, true]) {
  mount(null, guided)
  w.access.selectDay(today)
  click('timer')
  const running = w.access.session().running
  for (const page of ['home', 'workout', 'history']) {
    click(page)
    const saved = read()
    assert.deepEqual(
      Array.from(w.document.querySelectorAll('nav button'), (tab) => tab.textContent),
      ['Home', 'Library', 'Workout', 'History', 'Info', 'Profile'],
    )
    assert.equal(w.document.querySelectorAll('[data-act=help]').length, 1)
    assert.equal($('.accounttools [data-act=help]'), null)
    $('nav [data-act=help]').click()
    assert($('#sheet').open)
    assert.equal($('#sheet-title').textContent, 'How to use OnRepeat')
    assert.equal(w.document.querySelectorAll('.help-steps li').length, 3)
    assert.equal($('.help').textContent.includes('Weekly plan'), guided)
    assert.match($('.help').textContent, /Only checked sets/)
    assert.match($('.help').textContent, /Each hand/)
    assert.match($('.help').textContent, /Sync now/)
    $('.help summary').click()
    assert($('.help details').open)
    click('close')
    assert.equal($('#sheet').open, false)
    assert.equal(w.access.session().running, running)
    assert.equal(read(), saved)
    assert.equal($('nav .sel').textContent.toLowerCase(), page)
  }
  w.close()
}
