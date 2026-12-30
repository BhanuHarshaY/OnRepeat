const { moves, plans, week, demos, metadata, equipmentTypes, groups, loads, setKinds, originals } = library
const originalIDs = new Set(originals)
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
