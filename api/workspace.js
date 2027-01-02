const fs = require('node:fs/promises')
const path = require('node:path')
const library = require('../library')
const media = new Set(Object.values(library.demos).flatMap(({ still, loop }) => [still, loop]))

// Supabase verifies the bearer token. The RPC checks the session against auth.sessions.
// Neither the member nor the media path can be supplied as an arbitrary owner or file.
module.exports = async function workspace(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0')
  res.setHeader('Vary', 'Authorization')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  const fail = (code) =>
    res.status(code).json({ error: code === 503 ? 'temporarily_unavailable' : 'access_denied' })
  if (req.method !== 'GET') return fail(405)
  if (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') return fail(403)
  const authorization = req.headers.authorization || ''
  if (authorization.length > 16384 || !/^Bearer [A-Za-z0-9._-]+$/.test(authorization)) return fail(401)
  const base = (process.env.SUPABASE_URL || '').trim().replace(/\/$/, '')
  const apikey = (process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || '').trim()
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base) || !apikey) return fail(503)
  const { image, check } = req.query || {}
  if (image !== undefined && !media.has(image)) return fail(404)
  try {
    const response = await fetch(base + '/rest/v1/rpc/onrepeat_identity', {
      method: 'POST',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(9000),
      headers: { apikey, authorization, 'content-type': 'application/json' },
      body: '{}',
    })
    if (!response.ok) return fail([401, 403, 429].includes(response.status) ? response.status : 503)
    const member = await response.json()
    if (
      !member?.id ||
      !member.email ||
      !Number.isSafeInteger(member.expires) ||
      member.expires * 1000 <= Date.now()
    )
      return fail(401)
    if (image) {
      const bytes = await fs.readFile(path.join(process.cwd(), 'library', image))
      res.setHeader(
        'Content-Type',
        'image/' + (image.endsWith('.jpg') ? 'jpeg' : path.extname(image).slice(1)),
      )
      return res.status(200).send(bytes)
    }
    return res.status(200).json(check === '1' ? { member } : { member, library })
  } catch {
    return fail(503)
  }
}
