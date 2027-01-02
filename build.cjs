const fs = require('node:fs')
const library = require('./library')
const bundle = require('./src/build.cjs')
const js = bundle(process.env)
// Instructions are escaped in the renderer. Restrict labels used in accessible names.
for (const [key, row] of Object.entries(library.moves)) {
  if (!/^[a-zA-Z0-9_-]+$/.test(key) || /[<>"\x00]/.test(row[0] + row[6]))
    throw Error('Invalid catalog label ' + key)
}
for (const [id, { still, loop }] of Object.entries(library.demos)) {
  if (!library.moves[id]) throw Error('Unknown demo ' + id)
  for (const f of [still, loop])
    if (
      !/^demo\/(movepedia|robin)\/[a-zA-Z0-9_-]+\.(png|jpg|gif|webp)$/.test(f) ||
      !fs.existsSync('library/' + f)
    )
      throw Error('Missing ' + f)
}
// Only landing page and login assets belong in the static output. Never copy the whole source tree.
fs.rmSync('dist', { recursive: true, force: true })
fs.mkdirSync('dist')
for (const asset of [
  'index.html',
  'mark.svg',
  'icon.png',
  'plex.woff2',
  'font-license.txt',
  'app.webmanifest',
  'style.css',
  'auth.css',
  'rhythm.svg',
  'dumbbells.svg',
]) {
  fs.copyFileSync('public/' + asset, 'dist/' + asset)
}
fs.writeFileSync('dist/account.js', js)
fs.copyFileSync('worker.js', 'dist/sw.js')
console.log(
  'Account-required build ready.',
  Object.keys(library.moves).length,
  'exercises behind /api/workspace.',
)
