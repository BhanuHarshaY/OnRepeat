// Preserve old identifiers and set targets so existing histories and plans remain readable.
const originalIDs = new Set(Object.keys(moves))
const equipmentTypes = [
  'Machine',
  'Plate-loaded',
  'Smith machine',
  'Cable',
  'Assisted',
  'Dumbbell',
  'Barbell',
  'EZ bar',
  'Kettlebell',
  'Bodyweight',
  'Band',
  'Exercise ball',
  'Medicine ball',
  'Foam roll',
  'Other',
]
const groups = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Forearms',
  'Abs & core',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Hips',
  'Cardio',
  'Mobility',
  'Full body',
  'Neck',
]
const loads = [
  'Total weight',
  'Each hand',
  'Per side',
  'Assistance',
  'Added weight',
  'Bodyweight',
  'Seconds',
  'Minutes',
  'Weight + seconds',
]
const setKinds = ['Working', 'Warm-up', 'Drop', 'Failure']
const metadata = Object.create(null)
const normalize = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
function describe(id, group, tool, mode = 'Total weight', aliases = '') {
  const brand = ['Machine', 'Assisted', 'Plate-loaded', 'Cable'].includes(tool)
    ? 'hammer strength matrix life fitness technogym'
    : ''
  const legs = ['Quads', 'Hamstrings', 'Glutes', 'Calves', 'Hips'].includes(group) ? ' legs' : ''
  metadata[id] = {
    group,
    tool,
    mode,
    aliases,
    search: [moves[id][0], group, tool, aliases, brand, legs, moves[id][6]].map(normalize).join(' '),
  }
}
for (const [id, group, tool, mode, aliases] of [
  ['leg', 'Quads', 'Machine'],
  ['chest', 'Chest', 'Machine'],
  ['lat', 'Back', 'Cable', undefined, 'wide grip lat pull down'],
  ['row', 'Back', 'Plate-loaded', 'Total weight', 'iso row'],
  ['shoulder', 'Shoulders', 'Machine'],
  ['curl', 'Hamstrings', 'Machine'],
  ['bi', 'Biceps', 'Machine'],
  ['tri', 'Triceps', 'Cable', undefined, 'triceps rope push down'],
  ['plank', 'Abs & core', 'Bodyweight', 'Seconds'],
  ['bird', 'Abs & core', 'Bodyweight', 'Bodyweight'],
  ['bug', 'Abs & core', 'Bodyweight', 'Bodyweight'],
  ...['warm', 'walk', 'bike', 'cool', 'elliptical', 'erg', 'jog', 'easy'].map((id) => [
    id,
    'Cardio',
    'Machine',
    'Minutes',
    ['walk', 'cool', 'jog', 'easy'].includes(id) ? 'treadmill' : '',
  ]),
  ...['stretch', 'gentle'].map((id) => [id, 'Mobility', 'Bodyweight', 'Minutes']),
])
  describe(id, group, tool, mode, aliases)
function register(id, name, group, tool, mode, focus, tips, aliases = '', perSide = false) {
  const unit =
    mode === 'Minutes'
      ? 'min'
      : mode.includes('seconds') || mode === 'Seconds'
        ? 'sec'
        : perSide
          ? '/ side'
          : 'reps'
  moves[id] = [
    name,
    '',
    unit === 'min' ? 1 : 3,
    unit === 'sec' ? 30 : 10,
    unit,
    unit === 'min' ? 0 : 90,
    focus || group,
    tips || 'Follow the setup instructions on your machine.',
  ]
  describe(id, group, tool, mode, aliases)
}
register(
  'rotary',
  'Torso rotation machine',
  'Abs & core',
  'Machine',
  'Total weight',
  'Core, obliques',
  'Set the starting position and secure the pads according to the machine diagram.|Keep the supported part of your body still. Rotate smoothly within a comfortable range and return slowly.|Switch sides and record repetitions per side.',
  'rotary torso seated trunk twist abdominal rotation oblique',
  true,
)
register(
  'assistPull',
  'Assisted pull-up',
  'Back',
  'Assisted',
  'Assistance',
  'Lats, biceps, upper back',
  'Choose the counterweight before stepping onto the machine. Use the steps and handles to get into position.|Keep the pad under your knees or feet as directed. Pull smoothly, then lower with control.|Log the assistance selected on the stack. More assistance makes the movement easier.',
  'hammer strength pull up pullup chin up dip assist gravitron',
)
register(
  'isoPull',
  'Iso-lateral pulldown',
  'Back',
  'Plate-loaded',
  'Per side',
  'Lats, biceps, upper back',
  'Adjust the seat and thigh pad. Grip the overhead handles.|Pull the handles toward your shoulders without rocking. Return slowly.|Record plates on one side.',
  'hammer strength pull up pullup front lat pulldown high pull',
)
register(
  'assistDip',
  'Assisted dip',
  'Triceps',
  'Assisted',
  'Assistance',
  'Triceps, chest, shoulders',
  'Set the counterweight before mounting. Follow the machine instructions for the moving pad.|Bend your elbows to a comfortable depth, then press back up under control.',
  'assisted dips gravitron',
)
register(
  'assistChin',
  'Assisted chin-up',
  'Back',
  'Assisted',
  'Assistance',
  'Biceps, lats',
  'Select the assistance, then use the supported platform as directed.|With palms facing you, pull up without swinging and lower under control.',
  'gravitron chinup',
)
const extras = [
  ['vertical', 'Vertical traction', 'Back'],
  ['lowrow', 'Iso-lateral low row', 'Back', 'Plate-loaded'],
  ['pullover', 'Pullover machine', 'Back'],
  ['backext', 'Seated back extension', 'Back'],
  ['midrow', 'Seated row machine', 'Back'],
  ['tbar', 'Chest-supported T-bar row', 'Back', 'Plate-loaded'],
  ['pecpress', 'Converging chest press', 'Chest'],
  ['incline', 'Incline chest press machine', 'Chest'],
  ['decline', 'Decline chest press machine', 'Chest'],
  ['pecfly', 'Standing cable chest press', 'Chest', 'Cable'],
  ['lateral', 'Lateral raise machine', 'Shoulders'],
  ['rear', 'Rear delt fly machine', 'Shoulders'],
  ['dipplate', 'Plate-loaded seated dip', 'Triceps', 'Plate-loaded'],
  ['armext', 'Overhead triceps machine', 'Triceps'],
  ['abcoaster', 'Ab coaster', 'Abs & core', 'Plate-loaded'],
  ['knee', 'Captain’s chair knee raise', 'Abs & core', 'Bodyweight'],
  ['belt', 'Belt squat', 'Quads', 'Plate-loaded'],
  ['pendulum', 'Pendulum squat', 'Quads', 'Plate-loaded'],
  ['vSquat', 'V-squat', 'Quads', 'Plate-loaded'],
  ['hleg', 'Horizontal leg press', 'Quads'],
  ['angled', '45° leg press', 'Quads', 'Plate-loaded'],
  ['singlepress', 'Single-leg press', 'Quads'],
  ['drive', 'Hip thrust machine', 'Glutes', 'Plate-loaded'],
  ['kick', 'Glute kickback machine', 'Glutes'],
  ['multi', 'Multi-hip machine', 'Hips'],
  ['donkey', 'Donkey calf raise', 'Calves'],
  ['tib', 'Tibialis raise', 'Calves', 'Plate-loaded'],
  ['nordic', 'Nordic hamstring curl', 'Hamstrings', 'Bodyweight'],
  ['ski', 'SkiErg', 'Cardio'],
  ['arc', 'Arc trainer', 'Cardio'],
  ['climb', 'Vertical climber', 'Cardio'],
  ['spin', 'Spin bike', 'Cardio'],
  ['rope', 'Battle ropes', 'Full body', 'Other', 'Seconds'],
  ['hang', 'Dead hang', 'Back', 'Bodyweight', 'Seconds'],
  ['carry', 'Farmer’s carry', 'Full body', 'Dumbbell', 'Weight + seconds'],
  ['sideplank', 'Side plank', 'Abs & core', 'Bodyweight', 'Seconds'],
]
for (const [id, name, group, tool = 'Machine', mode] of extras)
  register(
    id,
    name,
    group,
    tool,
    mode ||
      (group === 'Cardio'
        ? 'Minutes'
        : tool === 'Bodyweight'
          ? 'Bodyweight'
          : tool === 'Plate-loaded'
            ? 'Per side'
            : 'Total weight'),
    group,
    '',
    {
      drive: 'glute drive booty builder',
      rear: 'reverse pec deck',
      ski: 'ski ergometer',
      climb: 'versaclimber',
      angled: 'sled leg press',
      vertical: 'lat pulldown',
      knee: 'vertical knee raise',
    }[id],
  )
for (const [id, ...row] of catalogRows)
  register(
    'db_' + id,
    ...row,
    {
      Butterfly: 'chest fly pec deck',
      Stairmaster: 'stairs stair climber',
      Pullups: 'hammer strength pull up bar bodyweight',
      Romanian_Deadlift: 'rdl',
      Dumbbell_Bench_Press: 'db bench press',
      'Barbell_Bench_Press_-_Medium_Grip': 'flat bench press',
      Thigh_Abductor: 'hip abduction outer thigh',
      Thigh_Adductor: 'hip adduction inner thigh',
      Barbell_Squat: 'back squat',
      Leg_Extensions: 'leg extension quad extension',
    }[id],
  )
const builtins = new Set(Object.keys(moves))
const localId = (id) => /^user_[a-f0-9-]{36}$/.test(id)
function installCustom(data) {
  for (const id of Object.keys(moves))
    if (!builtins.has(id)) {
      delete moves[id]
      delete metadata[id]
    }
  for (const [id, item] of Object.entries(data.custom || {})) {
    if (localId(id))
      register(
        id,
        esc(item.name),
        item.group,
        item.tool,
        item.mode,
        item.group,
        'Use your own setup notes for this exercise.',
      )
  }
}
