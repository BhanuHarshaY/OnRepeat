const symbols = {
  home: 'M3 10 12 3l9 7v11h-6v-7H9v7H3z',
  library: 'M4 4v16M9 4v16M14 5l6 15',
  profile: 'M12 3a4 4 0 1 0 .01 8 4 4 0 0 0-.01-8M4 21a8 7 0 0 1 16 0',
  star: 'M12 3l3 6 6 1-4.5 4.5 1 6L12 18l-5.5 2.5 1-6L3 10l6-1z',
  search: 'M17 17l4 4M10.5 3a7.5 7.5 0 1 0 .01 15 7.5 7.5 0 0 0-.01-15',
  up: 'M5 15l7-7 7 7',
  play: 'M7 4v16l13-8z',
  pause: 'M8 5v14m8-14v14',
  check: 'm4 12 5 5L20 6',
  plus: 'M12 4v16M4 12h16',
  x: 'm6 6 12 12M6 18 18 6',
  back: 'm14 6-6 6 6 6',
  next: 'm10 6 6 6-6 6',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  swap: 'M3 8h17l-4-4m5 12H4l4 4',
  down: 'm6 9 6 6 6-6',
  timer: 'M12 5a8 8 0 1 0 .01 0M10 2h4m-2 7v4l3 2m3-8 2-2',
  today: 'M5 7v10m-3-7v4M8 5v14m8-14v14m3-12v10m3-7v4M8 12h8',
  plan: 'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4m-8 7h2m4 0h2m-8 3h2',
  history: 'M4 11a8 8 0 1 1 2 7m-4-12 1 6 5-2m4-2v5l3 2',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1',
  settings: 'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  info: 'M12 3a9 9 0 1 0 .01 0M12 11v5m0-9v.1',
  skip: 'm6 5 10 7-10 7zM19 5v14',
  edit: 'm4 16 12-12 4 4L8 20H4zm10-10 4 4',
  minus: 'M4 12h16',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
}
function icon(k, size = 20) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${k === 'play' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="${k === 'check' ? 2.5 : 1.9}" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[k]}"/></svg>`
}
// Symmetric front and back muscle maps. Colored regions show areas of effort.
function anatomy(id) {
  const labels = (moves[id][6] + ' ' + metadata[id].group)
    .toLowerCase()
    .replace(/quadriceps/g, 'quads')
    .replace(/abdominals/g, 'core')
    .replace(/full body/g, 'back quads core chest')
    .replace(/cardio/g, 'quads calves')
  const segment = (key, d) =>
    `<path fill="${key.split('|').some((s) => labels.includes(s)) ? '#3056ef' : '#d6dbe6'}" stroke="#fff" stroke-width="1.2" d="${d}"/>`
  function body(back) {
    const half = `<path fill="#d6dbe6" d="M50 4Q38 3 40 17L45 26V32L34 36 23 46 14 85 8 106 11 110 16 108 29 79 33 65 37 87 33 110 36 145 34 162 37 189 30 198 46 198 47 153 50 113Z"/>
 ${segment(back ? 'upper back|back|traps|neck' : 'chest', back ? 'M50 29 28 40 39 53 50 66Z' : 'M49 39Q28 34 31 54Q35 61 49 58Z')}
 ${segment('shoulder', 'M35 36Q20 37 21 57L30 51Z')}
 ${segment(back ? 'triceps' : 'biceps', 'M30 52Q30 68 23 75L17 72 21 57Z')}
 ${segment('forearms', 'M22 77 13 98 8 97 16 73Z')}
 ${segment(back ? 'lats|upper back' : 'core', back ? 'M32 48 49 68V89L36 80Z' : 'M32 58 49 60V91H37Z')}
 ${segment(back ? 'glutes|hips' : 'hip flexors|hips', back ? 'M36 87 49 90 49 110Q40 114 32 106Z' : 'M36 87 49 92V109L33 98Z')}
 ${segment(back ? 'hamstrings' : 'quads', back ? 'M32 109Q39 113 49 112L46 144 36 141Z' : 'M33 100 49 111 46 141 39 144Q30 122 33 100Z')}
 ${segment(back ? 'calves' : 'shins', 'M36 147 46 146 43 183 38 183Q31 160 36 147Z')}`
    return '<g>' + half + '<g transform="translate(100 0) scale(-1 1)">' + half + '</g></g>'
  }
  return `<svg role="img" aria-label="Front and back muscle groups" viewBox="0 0 208 203" width="142" height="142">${body(false)}<g transform="translate(108 0)">${body(true)}</g></svg>`
}

// Thumbnails never animate. The motion preference lasts only for the signed-in session.
let animateDemos = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
function visual(id, thumbnail = false) {
  const demo = demos[id]
  const map =
    '<div class="map">' + anatomy(id) + (thumbnail ? '' : '<b>' + esc(metadata[id].group) + '</b>') + '</div>'
  if (!demo) return '<div class="visual">' + map + '</div>'
  const play = !thumbnail && animateDemos
  const file = play ? demo.loop : demo.still
  const fallback = play ? ' data-still="' + esc(demo.still) + '"' : ''
  return (
    '<div class="visual">' +
    map +
    '<img data-media="' +
    esc(file) +
    '"' +
    fallback +
    ' alt="' +
    (thumbnail ? '' : esc(moves[id][0]) + ' demonstration') +
    '"></div>'
  )
}
function motionControl(id) {
  if (!demos[id]) return ''
  return ico(
    'motion',
    animateDemos ? 'pause' : 'play',
    animateDemos ? 'Show still image' : 'Play demonstration',
    'motion',
    id,
  )
}
function toggleDemos() {
  animateDemos = !animateDemos
  for (const control of document.querySelectorAll('[data-act="motion"]')) {
    const id = control.dataset.v
    const frame = control.closest('.demonstration')
    frame.querySelector('.visual').outerHTML = visual(id)
    const focused = document.activeElement === control
    control.outerHTML = motionControl(id)
    if (focused) frame.querySelector('.motion').focus({ preventScroll: true })
    account.images(frame)
  }
}
