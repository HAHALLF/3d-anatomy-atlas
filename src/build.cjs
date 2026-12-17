// Build one self-contained viewer. No network or original GLB files are required.
const fs = require('node:fs')
const path = require('node:path')
const esbuild = require('esbuild')
const { Script } = require('node:vm')
const { meta, bytes } = require('./geometry.json')
const text = require('./descriptions.json')
const sources = require('./illustrations/workout-guide/sources.json')
const exercises = { stretch: [], strength: [] }
// Keep the original #stretch and #strength entry points on the shoulder examples.
for (const pack of ['shoulder', 'upper-body', 'hip-thigh', 'arm', 'lower-leg']) {
  for (const move of require('./exercises/' + pack + '.json')) {
    if (!Object.hasOwn(exercises, move.type)) throw Error('Unknown exercise type: ' + move.id)
    if (Object.hasOwn(sources, move.id)) move.upstream = sources[move.id]
    exercises[move.type].push(move)
  }
}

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

// Only accept the single monochrome path used by the vendored Workout Guide illustrations.
function workoutFrame(slug, frame) {
  const file = 'src/illustrations/workout-guide/' + slug + '/frame-' + frame + '.svg'
  const path = read(file)
    .trim()
    .match(
      /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="512" height="512" viewBox="0 0 512 512"><path fill="#fff" fill-rule="evenodd" d="([A-Za-z, .0-9-]+)"\s*\/><\/svg>$/,
    )
  if (!path) throw Error('Unexpected SVG format in ' + file)
  return (
    '<path id="pose-' +
    slug +
    '-' +
    frame +
    '" fill="currentColor" fill-rule="evenodd" d="' +
    path[1] +
    '"/>'
  )
}
const drawings = [
  'stretches',
  'rotation',
  'prone-t-raise',
  'upper-body',
  'arm',
  'hip-thigh',
  'bird-dog',
  'lower-leg',
]
  .map((name) => read('src/illustrations/' + name + '.svg'))
  .join('\n')
const frames = []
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
    const sequence = move.frames || (poses.length === 3 ? ['start', 'middle', 'end'] : ['start', 'end'])
    move.poseIds = sequence.map((frame) => 'pose-' + id + '-' + frame)
    if (move.frames) {
      if (
        move.frames.length !== poses.length ||
        new Set(move.frames).size !== poses.length ||
        move.frames.some((n) => ![1, 2, 3].includes(n))
      )
        throw Error('Invalid frame sequence in ' + id)
      for (const n of move.frames) frames.push(workoutFrame(id, n))
    } else {
      for (const key of move.poseIds) {
        if (!drawings.includes('id="' + key + '"')) throw Error('Missing illustration ' + key)
      }
    }
  }
}
const illustrations =
  drawings +
  '<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs>' +
  frames.join('\n') +
  '</defs></svg>\n'
const app = read('src/stretches.js') + '\n' + read('src/app.js')
new Script(app, { filename: 'app.js' })
function license(file) {
  return read(file).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

const slots = {
  __CODE_LICENSE__: license('LICENSE'),
  __LICENSE__: license(path.resolve(require.resolve('three'), '../../LICENSE')),
  __THREE__: outputFiles[0].text,
  __DATA__: JSON.stringify({ meta, text, bytes, exercises }).replaceAll('<', '\\u003c'),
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
