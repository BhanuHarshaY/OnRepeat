import { z } from 'zod'
z.config({ jitless: true })

// Use the same closed format at every trust boundary (upload, cache, sync).
export function validator({ moves, plans, loads, groups, equipmentTypes, setKinds }) {
  const builtin = new Set(Object.keys(moves))
  const local = z.string().regex(/^user_[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/)
  const exercise = z.string().refine((k) => builtin.has(k) || local.safeParse(k).success)
  const date = z.iso.date()
  const title = z.string().min(1).max(80)
  const plan = z.enum(Object.keys(plans))
  const unit = z.enum(['lb', 'kg'])
  const n = z.number().min(0).max(9999)
  const time = z.number().nonnegative().max(Number.MAX_SAFE_INTEGER)
  const kind = z.enum(setKinds).optional()
  const value = z.union([n, z.literal('')])
  const set = z.strictObject({
    w: value,
    r: value,
    done: z.boolean(),
    manual: z.boolean().optional(),
    kind,
    rpe: z.number().min(1).max(10).optional(),
    rir: z.number().int().min(0).max(10).optional(),
    distanceUnit: z.enum(['mi', 'km']).optional(),
    distance: n.optional(),
    speed: n.optional(),
    incline: n.optional(),
    level: n.optional(),
  })
  const prefs = { load: z.enum(loads).optional(), restSeconds: z.number().int().min(0).max(3600).optional() }
  const item = z.strictObject({
    id: exercise,
    unit,
    ...prefs,
    sets: z.array(set).min(1).max(20),
    done: z.boolean(),
    note: z.string().max(450).optional(),
    edited: z.boolean().optional(),
    feel: z.enum(['', 'Easy', 'Comfortable', 'Challenging', 'Too heavy']).optional(),
  })
  const day = z
    .strictObject({
      type: plan,
      items: z.array(item).max(250),
      modified: z.boolean().optional(),
      index: z.number().int().nonnegative(),
      elapsed: time,
      running: time,
      rest: time,
      finished: time,
    })
    .refine((s) => s.index <= s.items.length)
  const templateItem = z.strictObject({
    id: exercise,
    ...prefs,
    targets: z
      .array(z.strictObject({ r: n.positive(), kind }))
      .min(1)
      .max(20),
  })
  const schema = z.strictObject({
    days: z.record(date, day),
    plans: z.record(date, plan),
    updated: time,
    auto: z.boolean(),
    unit,
    custom: z
      .record(
        local,
        z.strictObject({
          name: title,
          tool: z.enum(equipmentTypes),
          group: z.enum(groups),
          mode: z.enum(loads),
        }),
      )
      .optional(),
    stars: z.record(exercise, z.literal(true)).optional(),
    prefs: z.record(exercise, z.strictObject(prefs)).optional(),
    templates: z
      .record(local, z.strictObject({ name: title, items: z.array(templateItem).min(1).max(250) }))
      .optional(),
  })
  return (data) => {
    try {
      // Reject unusual keys before a record parser can strip or coerce them.
      const serialized = JSON.stringify(data)
      if (serialized.length > 5000000 || /"(?:__proto__|constructor|prototype)":/.test(serialized))
        return false
      if (!schema.safeParse(data).success) return false
      const known = (id) => builtin.has(id) || Object.hasOwn(data.custom || {}, id)
      return (
        [...Object.keys(data.stars || {}), ...Object.keys(data.prefs || {})].every(known) &&
        [...Object.values(data.days), ...Object.values(data.templates || {})].every((s) =>
          s.items.every((t) => known(t.id)),
        )
      )
    } catch {
      return false
    }
  }
}
