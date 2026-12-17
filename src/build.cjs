// Build one self-contained viewer. No network or original GLB files are required.
const fs = require('node:fs')
const path = require('node:path')
const esbuild = require('esbuild')
const { Script } = require('node:vm')
const { meta, bytes } = require('./geometry.json')
const text = require('./descriptions.json')
const stretches = require('./stretches.json')

const root = path.resolve(__dirname, '..')
const read = (name) => fs.readFileSync(path.resolve(root, name), 'utf8')
const output = path.join(root, 'index.html')
const { outputFiles } = esbuild.buildSync({
  stdin: {
    contents: `export {
      Scene, OrthographicCamera, WebGLRenderer, WebGLRenderTarget, Vector2,
      Vector3, BufferGeometry, BufferAttribute, Color, Mesh, MeshBasicMaterial,
      GreaterDepth, ShaderMaterial, DoubleSide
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

const illustrations = read('src/illustrations/stretches.svg')
const targets = new Set()
for (const exercise of stretches) {
  if (
    !exercise.muscles?.length ||
    exercise.poses?.length !== 2 ||
    exercise.steps?.length !== 3 ||
    !exercise.source ||
    new URL(exercise.url).protocol !== 'https:'
  ) {
    throw Error('Incomplete stretch or missing source: ' + exercise.id)
  }
  for (const id of exercise.muscles) {
    if (!text[id] || text[id][2] > 2 || targets.has(id)) throw Error('Invalid stretch target ' + id)
    targets.add(id)
  }
  for (const pose of ['start', 'end']) {
    const id = 'pose-' + exercise.id + '-' + pose
    if (!illustrations.includes('id="' + id + '"')) throw Error('Missing illustration ' + id)
  }
}
const app = read('src/stretches.js') + '\n' + read('src/app.js')
new Script(app, { filename: 'app.js' })
function license(file) {
  return read(file).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

const slots = {
  __CODE_LICENSE__: license('LICENSE'),
  __LICENSE__: license(path.resolve(require.resolve('three'), '../../LICENSE')),
  __THREE__: outputFiles[0].text,
  __DATA__: JSON.stringify({ meta, text, bytes, stretches }).replaceAll('<', '\\u003c'),
  '/* stretch styles */': read('src/stretches.css'),
  '<!-- stretch illustrations -->': illustrations,
  __JS__: app,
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
  if (!fs.existsSync(output) || read('index.html') !== html) {
    console.error('index.html is out of date. Run npm run build and commit index.html with the sources.')
    process.exitCode = 1
  } else {
    console.log('index.html matches the source build.')
  }
} else {
  fs.writeFileSync(output, html)
  console.log('Built index.html (' + Buffer.byteLength(html) + ' bytes).')
}
