// Explicit preprocessing only. Ordinary builds reuse these exact compressed bytes.
const fs = require('node:fs')
const path = require('node:path')
const { gzipSync, gunzipSync } = require('node:zlib')
const { createHash } = require('node:crypto')
const { MeshoptSimplifier } = require('meshoptimizer')
const { meta, bytes } = require('./geometry.json')
const descriptions = require('./descriptions.json')
const assets = path.join(__dirname, '../assets')
const sha = (data) => createHash('sha256').update(data).digest('hex')
const sourceHash = (file) => sha(fs.readFileSync(path.join(__dirname, file)))
const data = gunzipSync(Buffer.from(bytes, 'base64'))
let offset = 0

function delta() {
  let n = 0
  for (let s = 0; s <= 28; s += 7) {
    const b = data[offset++]
    if (b === undefined || (s === 28 && b > 15)) throw Error('Invalid source delta')
    n |= (b & 127) << s
    if (b < 128) return (n >>> 1) ^ -(n & 1)
  }
}
function decode(n, m) {
  const pos = new Float32Array(n * 3)
  for (let c = 0; c < 3; c++) {
    let x = 0
    for (let i = c; i < pos.length; i += 3) pos[i] = x += delta()
  }
  const occ = data.subarray(offset, offset + n)
  const kind = data.subarray(offset + n, offset + 2 * n)
  offset += 2 * n
  const ix = new Uint16Array(m)
  let v = 0
  for (let i = 0; i < m; i++) {
    v += delta()
    if (v < 0 || v >= n) throw Error('Invalid source index')
    ix[i] = v
  }
  return { pos, occ, kind, ix }
}
function encode({ pos, occ, kind, ix }) {
  const out = []
  function write(value) {
    let v = (value << 1) ^ (value >> 31)
    while (v >>> 7) {
      out.push((v & 127) | 128)
      v >>>= 7
    }
    out.push(v)
  }
  for (let c = 0; c < 3; c++) {
    let x = 0
    for (let i = c; i < pos.length; i += 3) {
      write(pos[i] - x)
      x = pos[i]
    }
  }
  for (const v of occ) out.push(v)
  for (const v of kind) out.push(v)
  let last = 0
  for (const v of ix) {
    write(v - last)
    last = v
  }
  return Buffer.from(out)
}
function bounds(pos) {
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
  for (let i = 0; i < pos.length; i++) {
    const c = i % 3
    box[c] = Math.min(box[c], pos[i])
    box[c + 3] = Math.max(box[c + 3], pos[i])
  }
  return box
}
function degenerate(pos, a, b, c) {
  const x = pos[3 * b] - pos[3 * a],
    y = pos[3 * b + 1] - pos[3 * a + 1],
    z = pos[3 * b + 2] - pos[3 * a + 2]
  const u = pos[3 * c] - pos[3 * a],
    v = pos[3 * c + 1] - pos[3 * a + 1],
    w = pos[3 * c + 2] - pos[3 * a + 2]
  return y * w === z * v && z * u === x * w && x * v === y * u
}
function simplify({ pos, occ, kind, ix }, box) {
  const lock = new Uint8Array(kind.length)
  for (let i = 0; i < pos.length; i++)
    if (pos[i] === box[i % 3] || pos[i] === box[(i % 3) + 3]) lock[Math.floor(i / 3)] = 1
  const seams = new Map()
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i],
      b = ix[i + 1],
      c = ix[i + 2]
    if (kind[a] === kind[b] && kind[b] === kind[c]) continue
    lock[a] = lock[b] = lock[c] = 1
    const key = a + ',' + b + ',' + c
    seams.set(key, (seams.get(key) || 0) + 1)
  }
  const [indices] = MeshoptSimplifier.simplifyWithAttributes(
    ix,
    pos,
    3,
    Float32Array.from(occ, (v) => v / 255),
    1,
    [0.1],
    lock,
    Math.floor(ix.length / 6) * 3,
    0.003,
    ['LockBorder'],
  )
  if (!indices.length || indices.length % 3) throw Error('Invalid triangle count')
  const remap = new Map(),
    positions = [],
    shading = [],
    tissue = []
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2]
    if (Math.max(a, b, c) >= kind.length || degenerate(pos, a, b, c)) throw Error('Invalid triangle')
    if (kind[a] !== kind[b] || kind[b] !== kind[c]) {
      const key = a + ',' + b + ',' + c
      if (!seams.has(key)) throw Error('Changed tissue boundary')
      if (seams.get(key) === 1) seams.delete(key)
      else seams.set(key, seams.get(key) - 1)
    }
    for (let j = i; j < i + 3; j++) {
      const v = indices[j]
      if (!remap.has(v)) {
        remap.set(v, remap.size)
        positions.push(pos[3 * v], pos[3 * v + 1], pos[3 * v + 2])
        shading.push(occ[v])
        tissue.push(kind[v])
      }
      indices[j] = remap.get(v)
    }
  }
  if (seams.size || bounds(positions).some((v, i) => v !== box[i]))
    throw Error('Lost boundary or extremum')
  return { pos: positions, occ: shading, kind: tissue, ix: indices }
}
async function pack() {
  await MeshoptSimplifier.ready
  const boxes = [],
    chunks = {},
    streams = { shell: [], inner: [], extra: [] }
  let reduced = 0,
    fallback = 0,
    before = 0,
    after = 0
  for (const [index, [key, , , n, m]] of meta.entries()) {
    const layer = descriptions[key][2]
    const name = ['shell', 'inner', 'inner', 'shell', 'extra', 'extra'][layer]
    let mesh = decode(n, m)
    const box = bounds(mesh.pos)
    boxes.push(box)
    if (m > 15000) {
      try {
        mesh = simplify(mesh, box)
        reduced++
      } catch (error) {
        fallback++
        console.warn('Keeping original mesh', index, key, error.message)
      }
    }
    before += m / 3
    after += mesh.ix.length / 3
    streams[name].push({ row: [index, mesh.kind.length, mesh.ix.length], data: encode(mesh) })
  }
  if (offset !== data.length) throw Error('Unexpected source length')
  fs.mkdirSync(assets, { recursive: true })
  for (const file of fs.readdirSync(assets))
    if (/^geo-.*\.bin$/.test(file)) fs.unlinkSync(path.join(assets, file))
  for (const [name, items] of Object.entries(streams)) {
    const raw = Buffer.concat(items.map((item) => item.data)),
      compressed = gzipSync(raw, { level: 9 })
    const compressedSha256 = sha(compressed),
      file = 'assets/geo-' + name + '.' + compressedSha256.slice(0, 8) + '.bin'
    fs.writeFileSync(path.join(__dirname, '..', file), compressed)
    chunks[name] = {
      file,
      compressedSha256,
      rawSha256: sha(raw),
      compressedBytes: compressed.length,
      rawBytes: raw.length,
      rows: items.map((item) => item.row),
    }
    console.log(name, items.length, raw.length, compressed.length)
  }
  const source = {
    geometrySha256: sourceHash('geometry.json'),
    descriptionsSha256: sourceHash('descriptions.json'),
  }
  fs.writeFileSync(path.join(assets, 'manifest.json'), JSON.stringify({ source, boxes, chunks }) + '\n')
  console.log({ reduced, fallback, before, after })
}
pack().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
