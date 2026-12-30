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
// Original side-view movement diagrams available even before photos have cached.
function drawing(id, end = false) {
  const ink = '#192747',
    blue = '#3658ee',
    skin = '#c78863',
    steel = '#8591a5'
  let scene = ''
  function line(points, w, c) {
    scene +=
      '<polyline points="' +
      points +
      '" stroke="' +
      c +
      '" stroke-width="' +
      w +
      '" fill="none" stroke-linejoin="round" stroke-linecap="round"/>'
  }
  function dot(x, y, r, c) {
    scene += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>'
  }
  function person(head, shoulder, hip, knee, foot, elbow, hand, farLeg = '', farArm = '') {
    if (farLeg) line(hip + ' ' + farLeg, 12, '#687790')
    if (farArm) line(shoulder + ' ' + farArm, 9, '#ab7159')
    line(shoulder + ' ' + head, 10, skin)
    line(hip + ' ' + knee + ' ' + foot, 14, ink)
    line(hip + ' ' + shoulder, 27, blue)
    line(shoulder + ' ' + elbow + ' ' + hand, 9, skin)
    line(shoulder + ' ' + shoulder, 13, blue)
    const [x, y] = head.split(' ').map(Number)
    dot(x, y, 13, skin)
    line(x - 10 + ' ' + (y - 4) + ' ' + (x - 5) + ' ' + (y - 10) + ' ' + (x + 9) + ' ' + (y - 9), 10, ink)
  }
  const machine = (p, w = 6) => line(p, w, steel),
    pad = (p) => line(p, 12, ink)
  line('60 186 300 186', 2, '#cdd3df')
  if (id === 'assistPull' || id === 'assistChin') {
    machine('94 180 259 180 259 15 175 15')
    machine('224 17 224 178', 4)
    pad('142 15 211 15')
    const y = end ? 0 : 35
    pad('142 ' + (134 + y) + ' 206 ' + (134 + y))
    machine('206 ' + (134 + y) + ' 224 ' + (134 + y))
    person(
      '165 ' + (23 + y),
      '164 ' + (47 + y),
      '163 ' + (92 + y),
      '177 ' + (120 + y),
      '132 ' + (124 + y),
      end ? '193 62' : '180 48',
      '177 15',
    )
  } else if (id === 'isoPull') {
    machine('89 178 279 178 279 34 238 34')
    machine('132 124 132 178')
    pad('107 119 175 119')
    pad('184 94 213 94')
    const hand = end ? '180 79' : '177 12'
    machine('255 34 ' + hand)
    dot(235, end ? 48 : 28, 17, ink)
    dot(235, end ? 48 : 28, 6, steel)
    person('133 42', '133 68', '143 106', '201 111', '209 170', end ? '160 103' : '155 40', hand)
  } else if (id === 'rotary') {
    machine('82 181 267 181 267 45 232 45')
    machine('165 121 165 179')
    pad('126 122 204 122')
    pad('119 173 210 173')
    const a = end ? 23 : 0
    line('163 110 163 63', 36, blue)
    line('146 61 181 61', 17, blue)
    line('149 111 137 122 136 161', 14, ink)
    line('176 111 189 122 190 161', 14, ink)
    line('145 61 ' + (124 + a) + ' 87 ' + (135 + a) + ' 67', 10, skin)
    line('183 61 ' + (203 + a) + ' 87 ' + (192 + a) + ' 67', 10, skin)
    dot(163 + a / 3, 34, 15, skin)
    line(151 + a / 3 + ' 30 ' + (157 + a / 3) + ' 21 ' + (174 + a / 3) + ' 22', 9, ink)
    machine(135 + a + ' 64 ' + (135 + a) + ' 87 ' + (192 + a) + ' 87 ' + (192 + a) + ' 64', 5)
    line('115 43 102 49 111 54', 3, blue)
    line('103 49 116 46 129 45', 3, blue)
  } else if (id === 'leg') {
    machine('65 178 293 178 293 45 165 173')
    machine('151 165 281 35', 9)
    pad('73 83 129 154 159 154')
    pad(end ? '239 23 283 74' : '204 59 248 110')
    person(
      '104 67',
      '112 94',
      '146 138',
      end ? '195 86' : '177 74',
      end ? '252 50' : '218 90',
      '110 129',
      '136 150',
    )
  } else if (id === 'bird' || id === 'plank') {
    const b = id === 'bird'
    person(
      '253 102',
      '222 101',
      b ? '141 101' : '150 126',
      b ? '141 175' : '97 149',
      b ? '82 175' : '46 177',
      b ? '222 139' : '225 176',
      b ? '223 176' : '271 176',
      b ? '93 102 42 101' : '',
      b ? '265 88 310 84' : '',
    )
  } else if (id === 'bug') {
    person(
      '72 164',
      '98 164',
      '176 164',
      '175 105',
      '234 104',
      '98 120',
      '96 77',
      '241 150 304 153',
      '64 132 19 124',
    )
  } else if (['easy', 'warm', 'cool', 'walk', 'jog', 'elliptical'].includes(id)) {
    machine('83 179 270 179 257 52 231 52')
    pad('95 173 260 173')
    person(
      '179 31',
      '175 58',
      '164 110',
      '201 135',
      '221 166',
      '194 91',
      '218 71',
      '142 142 112 164',
      '143 80 125 62',
    )
  } else if (id === 'bike') {
    dot(220, 147, 33, steel)
    dot(220, 147, 24, '#ebeefa')
    machine('111 179 261 179 224 155 245 79 224 79')
    machine('151 104 175 175')
    pad('123 106 166 106')
    person('196 32', '182 52', '147 94', '197 113', '172 163', '215 89', '239 79', '178 139 200 149')
  } else if (['gentle', 'stretch', 'erg'].includes(id)) {
    person('184 91', '164 105', '120 164', '188 164', '254 164', '204 134', '235 144')
    machine('88 178 272 178')
  } else if (id === 'tri') {
    machine('240 178 240 19 202 19')
    line('202 19 ' + (end ? '179 124' : '198 81'), 3, ink)
    person(
      '162 29',
      '157 55',
      '149 105',
      '161 140',
      '153 177',
      '166 88',
      end ? '179 124' : '198 81',
      '130 142 117 178',
    )
  } else {
    machine('89 178 267 178 267 40 238 40')
    machine('143 123 143 178')
    pad('114 120 183 120')
    if (id === 'row') pad('193 62 193 91')
    else if (id !== 'lat') pad('110 59 110 117')
    const [elbow, hand] = {
      chest: end ? ['189 60', '231 60'] : ['136 90', '173 62'],
      lat: end ? ['166 105', '185 70'] : ['164 43', '177 9'],
      shoulder: end ? ['147 42', '149 9'] : ['176 84', '177 45'],
      row: end ? ['125 97', '173 82'] : ['202 70', '244 70'],
      curl: ['155 94', '187 108'],
      bi: end ? ['176 89', '169 47'] : ['176 89', '213 114'],
    }[id] || ['161 92', '190 98']
    if (id === 'lat') line('253 8 174 8 ' + hand, 3, ink)
    if (id === 'bi') pad('151 76 190 104')
    person(
      id === 'row' ? '173 39' : '146 40',
      id === 'row' ? '160 66' : '140 67',
      '143 106',
      '202 111',
      id === 'curl' && !end ? '257 125' : '210 170',
      elbow,
      hand,
    )
    if (id === 'curl') dot(end ? 199 : 250, end ? 159 : 134, 11, steel)
    else {
      machine('267 42 ' + hand, 4)
      dot(...hand.split(' ').map(Number), 5, ink)
    }
  }
  return (
    '<svg class="pose" viewBox="0 0 360 204" role="img" aria-label="' +
    moves[id][0] +
    ' movement diagram">' +
    scene +
    '</svg>'
  )
}
function hasDrawing(id) {
  return (
    ['rotary', 'assistPull', 'assistChin', 'isoPull'].includes(id) ||
    (originalIDs.has(id) && !['gentle', 'stretch', 'erg'].includes(id))
  )
}
function visual(id, n = 0) {
  const src = demos[id]?.[n] || demos[id]?.[0]
  const pose = hasDrawing(id)
  return (
    '<div class="visual">' +
    (pose
      ? drawing(id, !!n)
      : '<div class="map">' + anatomy(id) + '<b>' + metadata[id].group + '</b></div>') +
    (src ? '<img data-media="' + esc(src) + '" alt="' + moves[id][0] + ' demonstration">' : '') +
    '</div>'
  )
}
