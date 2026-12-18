// Both viewers consume the checked-in chunks without recompression.
const { createHash } = require('node:crypto')
const { gunzipSync } = require('node:zlib')
const fs = require('node:fs')
const path = require('node:path')
const esbuild = require('esbuild')
const { Script } = require('node:vm')
const { meta } = require('./geometry.json')
const text = require('./descriptions.json')
const animations = require('./animations')
const exercises = { stretch: [], strength: [] }
// Keep the original #stretch and #strength entry points on the shoulder examples.
for (const pack of ['shoulder', 'upper-body', 'hip-thigh', 'arm', 'lower-leg']) {
  for (const move of require('./exercises/' + pack + '.json')) {
    if (!Object.hasOwn(exercises, move.type)) throw Error('Unknown exercise type: ' + move.id)
    exercises[move.type].push(move)
  }
}

const root = path.resolve(__dirname, '..')
const read = (name) => fs.readFileSync(path.resolve(root, name), 'utf8')
const offline = process.argv.includes('--offline')
const filename = offline ? 'dist/3d-anatomy-atlas-offline.html' : 'index.html'
const output = path.join(root, filename)
const sha = (data) => createHash('sha256').update(data).digest('hex')
const { source, boxes, chunks } = require('../assets/manifest.json')
function verify(ok, what) {
  if (!ok) throw Error('Invalid web geometry: ' + what + '. Run npm run pack:web.')
}
for (const name of ['geometry', 'descriptions'])
  verify(source[name + 'Sha256'] === sha(read('src/' + name + '.json')), name)
verify(
  meta.length === 748 &&
    boxes.length === meta.length &&
    boxes.every((b) => b.length === 6 && b.every(Number.isSafeInteger)),
  'boxes',
)
const seen = new Set(),
  inline = offline ? {} : undefined
verify(Object.keys(chunks).length === 3, 'chunk count')
for (const name of ['shell', 'inner', 'extra']) {
  const chunk = chunks[name]
  verify(
    chunk &&
      /^[a-f0-9]{64}$/.test(chunk.compressedSha256) &&
      chunk.file === 'assets/geo-' + name + '.' + chunk.compressedSha256.slice(0, 8) + '.bin',
    name,
  )
  const bytes = fs.readFileSync(path.join(root, chunk.file))
  verify(bytes.length === chunk.compressedBytes && sha(bytes) === chunk.compressedSha256, chunk.file)
  const raw = gunzipSync(bytes)
  verify(raw.length === chunk.rawBytes && sha(raw) === chunk.rawSha256, 'raw ' + name)
  if (offline) inline[name] = bytes.toString('base64')
  for (const [index, n, m] of chunk.rows) {
    const row = meta[index]
    verify(
      Number.isInteger(index) &&
        row &&
        !seen.has(index) &&
        Number.isInteger(n) &&
        n > 0 &&
        n <= row[3] &&
        Number.isInteger(m) &&
        m > 0 &&
        m <= row[4] &&
        m % 3 === 0 &&
        ['shell', 'inner', 'inner', 'shell', 'extra', 'extra'][text[row[0]][2]] === name,
      'row ' + index,
    )
    seen.add(index)
  }
}
verify(seen.size === meta.length, 'coverage')
const { outputFiles } = esbuild.buildSync({
  stdin: {
    contents: `export {
      Scene, OrthographicCamera, WebGLRenderer, WebGLRenderTarget, Vector2,
      Vector3, BufferGeometry, BufferAttribute, Color, Mesh, MeshBasicMaterial,
      Box3, GreaterDepth, ShaderMaterial, DoubleSide, SphereGeometry, CylinderGeometry, BoxGeometry, ConeGeometry, MeshLambertMaterial, HemisphereLight, DirectionalLight
    } from 'three'`,
    resolveDir: __dirname,
  },
  write: false,
  format: 'iife',
  globalName: 'THREE',
  bundle: true,
  minify: true,
})

for (const [key] of meta) {
  if (text[key]?.length !== 5) throw Error('Missing description for ' + key)
}

const identifiers = new Set()
for (const [type, moves] of Object.entries(exercises)) {
  if (!moves.length) throw Error('Empty exercise list: ' + type)
  for (const move of moves) {
    const { id, muscles, secondary = [], steps, poses } = move
    if (
      !/^[a-z][a-z-]*$/.test(id) ||
      identifiers.has(id) ||
      !move.name ||
      !move.view ||
      !muscles?.length ||
      !move.source ||
      new URL(move.url).protocol !== 'https:' ||
      !(type === 'strength' ? move.equipment : move.duration) ||
      ![2, 3].includes(poses?.length) ||
      steps?.length !== 3 ||
      [...steps, ...poses, move.tip].some((s) => !s?.trim())
    )
      throw Error('Invalid or incomplete exercise: ' + id)
    identifiers.add(id)
    const targets = [...muscles, ...secondary]
    if (
      new Set(targets).size !== targets.length ||
      !move.region ||
      targets.some((k) => !text[k] || text[k][2] > 2)
    ) {
      throw Error('Invalid exercise target in ' + id)
    }
    const spec = animations[id]
    if (
      !spec ||
      spec.phaseTimes.length !== poses.length ||
      !spec.timeline.pose ||
      !spec.highlight.length ||
      !spec.camera.span
    )
      throw Error('Invalid animation ' + id)
  }
}
if (identifiers.size !== 58 || identifiers.size !== Object.keys(animations).length)
  throw Error('Animation catalog mismatch')
const player = esbuild.buildSync({
  entryPoints: [path.join(__dirname, 'animations/player.js')],
  bundle: true,
  format: 'iife',
  globalName: 'ExerciseAnimation',
  write: false,
  minify: true,
}).outputFiles[0].text
const app = player + '\n' + read('src/stretches.js') + '\n' + read('src/app.js')
new Script(app, { filename: 'app.js' })
function license(file) {
  return read(file).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

const slots = {
  __CODE_LICENSE__: license('LICENSE'),
  __LICENSE__: license(path.resolve(require.resolve('three'), '../../LICENSE')),
  __THREE__: outputFiles[0].text,
  __DATA__: JSON.stringify({ meta, text, boxes, chunks, inline, exercises }).replaceAll('<', '\\u003c'),
  '/* stretch styles */': read('src/stretches.css'),
  __JS__: esbuild.transformSync(app, { format: 'iife', minify: true, charset: 'utf8' }).code,
}
let html = read('src/atlas.html')
for (const [token, value] of Object.entries(slots)) {
  if (html.indexOf(token) === -1 || html.indexOf(token) !== html.lastIndexOf(token)) {
    throw Error('Expected exactly one ' + token + ' in src/atlas.html')
  }
  // Use a callback so JavaScript strings containing dollar signs survive verbatim.
  html = html.replace(token, () => value)
}

if (process.argv.includes('--check')) {
  if (!fs.existsSync(output) || read(filename) !== html) {
    console.error('index.html is out of date. Run npm run build and commit index.html with the sources.')
    process.exitCode = 1
  } else {
    console.log('index.html matches the source build.')
  }
} else {
  if (offline) fs.mkdirSync(path.dirname(output), { recursive: true })
  fs.writeFileSync(output, html)
  console.log('Built ' + filename + ' (' + Buffer.byteLength(html) + ' bytes).')
}
