// Usage: node scripts/import-demos.cjs /path/to/free-exercise-db-animations /path/to/free-exercise-animations
// Run only when refreshing the vendored media. The production build is offline.
const fs = require('node:fs')
const path = require('node:path')
const [movepedia, robin] = process.argv.slice(2)
const read = (dir, name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')).exercises
const matches = read(movepedia, 'matches.json')
const extras = read(robin, 'index.json')
const dest = path.resolve(__dirname, '../library/demo')
const manifest = { movepedia: {}, robin: {} }

// Omit variants that would change equipment, loading, support, or the intended movement.
const omit = new Set([
  'Bent_Over_Low-Pulley_Side_Lateral',
  'Close-Grip_EZ_Bar_Curl',
  'Crossover_Reverse_Lunge',
  'Dumbbell_One-Arm_Triceps_Extension',
  'Kettlebell_Arnold_Press',
  'Kettlebell_Seated_Press',
  'Medicine_Ball_Scoop_Throw',
  'Middle_Back_Stretch',
  'One_Handed_Hang',
  'Press_Sit-Up',
  'Seated_One-Arm_Dumbbell_Palms-Down_Wrist_Curl',
  'Seated_One-Arm_Dumbbell_Palms-Up_Wrist_Curl',
])
const supplemental = {
  db_Seated_Dumbbell_Inner_Biceps_Curl: 'seated-inner-biceps-curl',
  'db_Standing_Inner-Biceps_Curl': 'standing-inner-biceps-curl',
  db_Lower_Back_Curl: 'lower-back-curl',
  db_Standing_Front_Barbell_Raise_Over_Head: 'barbell-front-raise-overhead',
  'db_Seated_Bent-Over_Two-Arm_Dumbbell_Triceps_Extension': 'dumbbell-seated-kickback',
  'db_Seated_Bent-Over_One-Arm_Dumbbell_Triceps_Extension': 'seated-one-arm-kickback',
  'db_Dumbbell_One-Arm_Triceps_Extension': 'seated-one-arm-overhead-extension',
  db_Smith_Machine_Leg_Press: 'smith-machine-leg-press',
  donkey: 'lever-donkey-calf-raise',
}
function copy(dir, file, source, id, extension) {
  if (!/^[a-zA-Z0-9_-]+$/.test(id) || !/^exercises\/[a-zA-Z0-9_/-]+\.[a-z]+$/.test(file))
    throw Error('Invalid source path ' + file)
  fs.mkdirSync(path.join(dest, source), { recursive: true })
  fs.copyFileSync(path.join(dir, file), path.join(dest, source, id + '.' + extension))
}
for (const { id, note } of matches) {
  if (omit.has(id)) continue
  copy(movepedia, 'exercises/' + id + '/0.jpg', 'movepedia', id, 'jpg')
  copy(movepedia, 'exercises/' + id + '/animation.webp', 'movepedia', id, 'webp')
  manifest.movepedia[id] = note || ''
}
for (const [key, id] of Object.entries(supplemental)) {
  const entry = extras.find((x) => x.id === id)
  for (const ext of ['gif', 'png']) {
    const asset = entry.files.find((f) => f.figure === 'man' && f.format === ext)
    copy(robin, asset.file, 'robin', id, ext)
  }
  manifest.robin[key] = id
}
fs.writeFileSync(path.join(dest, '../animations.json'), JSON.stringify(manifest, null, 2) + '\n')
