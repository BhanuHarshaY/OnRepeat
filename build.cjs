const fs = require('node:fs'),
  vm = require('node:vm')
require('./src/build.cjs')(process.env)
const run = (file) => fs.readFileSync('public/' + file + '.js', 'utf8')
const { moves, demos } = vm.runInNewContext(
  ['moves', 'catalog', 'exercises', 'demos'].map(run).join(';\n') + ';({moves,demos})',
)
const files = Object.values(demos).flat()
for (const key of Object.keys(demos)) if (!moves[key]) throw Error('Unknown demonstration ' + key)
for (const file of files) if (!fs.existsSync('public/' + file)) throw Error('Missing ' + file)
fs.writeFileSync('public/config.js', 'window.cloud=' + Boolean(process.env.BLOB_READ_WRITE_TOKEN) + ';')
fs.writeFileSync(
  'public/sw.js',
  fs
    .readFileSync('worker.js', 'utf8')
    .replace('CACHE_VERSION', 'onrepeat-' + Date.now())
    .replace('PHOTO_FILES', JSON.stringify(files)),
)
console.log(Object.keys(moves).length, 'exercises and', files.length, 'licensed images')
if (process.env.BLOB_READ_WRITE_TOKEN) require('./smoke.cjs')
