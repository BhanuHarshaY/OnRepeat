const { movepedia, robin } = require('./animations.json')

// Keep the workout IDs independent of upstream filenames and older plan aliases.
const equivalents = {
  walk: 'Walking_Outdoor',
  easy: 'Walking_Outdoor',
  tbar: 'Lying_T-Bar_Row',
  pecpress: 'Leverage_Chest_Press',
  incline: 'Leverage_Incline_Chest_Press',
  decline: 'Leverage_Decline_Chest_Press',
  pecfly: 'Standing_Cable_Chest_Press',
  rear: 'Reverse_Machine_Flyes',
  dipplate: 'Dip_Machine',
  angled: 'Leg_Press',
  nordic: 'Floor_Glute-Ham_Raise',
  spin: 'Bicycling_Stationary',
  rope: 'Battling_Ropes',
  carry: 'Farmers_Walk',
  sideplank: 'Side_Bridge',
}

module.exports = function demosFor(moves) {
  const demos = {}
  for (const [key, row] of Object.entries(moves)) {
    const id = equivalents[key] || (key.startsWith('db_') ? key.slice(3) : row[1])
    if (!id || !Object.hasOwn(movepedia, id)) continue
    const base = 'demo/movepedia/' + id
    const note = key === 'stretch' || key === 'gentle' ? 'Example stretch for the hamstrings.' : movepedia[id]
    demos[key] = { still: base + '.jpg', loop: base + '.webp', note }
  }
  for (const [key, id] of Object.entries(robin)) {
    const base = 'demo/robin/' + id
    demos[key] = { still: base + '.png', loop: base + '.gif', note: '' }
  }
  return demos
}
