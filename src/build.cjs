const { buildSync } = require('esbuild')
const fs = require('node:fs')
const path = require('node:path')
function workoutSource(testHook = '') {
  const sources = ['exercises', 'art', 'training', 'app'].map((f) =>
    fs.readFileSync(path.join(__dirname, '../public', f + '.js'), 'utf8'),
  )
  return (
    'function mountWorkout(library,account,signal){\n' +
    sources.join(';\n') +
    '\n' +
    testHook +
    '\nreturn ui\n}'
  )
}
function bundle(env) {
  const url = (env.SUPABASE_URL || '').trim().replace(/\/$/, '')
  const key = (env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || '').trim()
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) throw Error('Set a hosted SUPABASE_URL')
  let anon = false
  try {
    anon = key.startsWith('eyJ') && JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role === 'anon'
  } catch {}
  if (!anon && !/^sb_publishable_[\w-]+$/.test(key))
    throw Error('Expected a Supabase publishable key. Do not use a secret key.')
  const source = fs.readFileSync(path.join(__dirname, 'account.mjs'), 'utf8')
  return buildSync({
    stdin: { contents: source + '\n' + workoutSource(), resolveDir: __dirname, loader: 'js' },
    write: false,
    bundle: true,
    minify: true,
    platform: 'browser',
    target: 'es2021',
    define: {
      PROJECT_URL: JSON.stringify(url),
      PUBLIC_KEY: JSON.stringify(key),
      GOOGLE_ENABLED: JSON.stringify(env.ONREPEAT_GOOGLE_ENABLED === 'true'),
    },
  }).outputFiles[0].text
}
module.exports = bundle
module.exports.workoutSource = workoutSource
