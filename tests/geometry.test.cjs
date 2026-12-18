const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { readFileSync, readdirSync } = require('node:fs')
const { join } = require('node:path')
const { test } = require('node:test')
const { gunzipSync } = require('node:zlib')

function readData(file) {
  const source = readFileSync(join(__dirname, '..', 'src', file), 'utf8')
  try {
    return JSON.parse(source)
  } catch {
    // The geometry file contains a very long line of embedded binary data.
    assert.fail(`Invalid JSON in ${file}`)
  }
}

const { meta, bytes } = readData('geometry.json')
const descriptions = readData('descriptions.json')
const regions = new Set([
  '头颈',
  '肩背',
  '胸腹',
  '腰盆',
  '上臂',
  '前臂',
  '手部',
  '大腿',
  '膝部',
  '小腿',
  '足部',
])
const hasText = (value) => typeof value === 'string' && value.trim().length > 0

function checkMetadata() {
  assert.ok(Array.isArray(meta) && meta.length > 0, 'Missing mesh metadata')
  const structures = new Map()
  for (const [i, row] of meta.entries()) {
    assert.ok(Array.isArray(row) && row.length === 6, `Invalid mesh row ${i}`)
    const [key, name, side, vertices, indices, mirrored] = row
    assert.ok(typeof key === 'string' && /^[bmlj]\d+$/.test(key), `Invalid ID in row ${i}`)
    assert.ok(hasText(name), `${key}: missing mesh name`)
    assert.ok([-1, 0, 1].includes(side), `${key}: invalid side`)
    assert.ok(typeof mirrored === 'boolean' && (!mirrored || side === 1), `${key}: invalid reflection`)
    assert.ok(
      Number.isInteger(vertices) && vertices > 0 && vertices < 65535,
      `${key}: invalid vertex count`,
    )
    assert.ok(
      Number.isSafeInteger(indices) && indices > 0 && indices % 3 === 0,
      `${key}: invalid triangle list`,
    )

    // Asymmetric pairs have two rows. Symmetric pairs share the right mesh.
    if (!structures.has(key)) structures.set(key, { name, sides: new Set() })
    const structure = structures.get(key)
    assert.ok(structure.name === name, `${key}: inconsistent mesh names`)
    for (const s of mirrored ? [1, -1] : [side]) {
      assert.ok(!structure.sides.has(s), `${key}: duplicate mesh on side ${s}`)
      structure.sides.add(s)
    }
  }

  for (const [key, { sides }] of structures) {
    assert.ok(sides.has(0) ? sides.size === 1 : sides.size === 2, `${key}: incomplete or mixed sides`)
    const entry = descriptions[key]
    assert.ok(Array.isArray(entry) && entry.length === 5, `${key}: missing or invalid description`)
    const [name, region, layer, location, action] = entry
    assert.ok([name, location, action].every(hasText), `${key}: empty description field`)
    assert.ok(regions.has(region), `${key}: unknown region`)
    assert.ok(Number.isInteger(layer) && layer >= 0 && layer <= 5, `${key}: unknown layer`)
  }
  for (const key of Object.keys(descriptions)) {
    assert.ok(structures.has(key), `${key}: description has no geometry`)
  }
}

function checkStream(data, rows = meta) {
  const boxes = []
  let offset = 0

  // pack.cjs stores signed 32-bit deltas as ZigZag-encoded varints.
  function delta(key) {
    let value = 0
    for (let shift = 0; shift <= 28; shift += 7) {
      if (offset >= data.length) assert.fail(`${key}: truncated delta at byte ${offset}`)
      const byte = data[offset++]
      if (shift === 28 && byte > 15) assert.fail(`${key}: delta overflow at byte ${offset - 1}`)
      value |= (byte & 127) << shift
      if (byte < 128) return (value >>> 1) ^ -(value & 1)
    }
  }

  for (const [key, , , vertices, indices] of rows) {
    // Three coordinate streams, then one shading byte and one tissue byte per vertex.
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
    for (let c = 0; c < 3; c++) {
      let v = 0
      for (let i = 0; i < vertices; i++) {
        v += delta(key)
        box[c] = Math.min(box[c], v)
        box[c + 3] = Math.max(box[c + 3], v)
      }
    }
    boxes.push(box)
    assert.ok(offset + 2 * vertices <= data.length, `${key}: truncated vertex attributes`)
    offset += vertices
    for (let i = 0; i < vertices; i++) {
      if (data[offset++] > 2) assert.fail(`${key}: invalid tissue type at vertex ${i}`)
    }

    let vertex = 0
    for (let i = 0; i < indices; i++) {
      vertex += delta(key)
      if (vertex < 0 || vertex >= vertices) assert.fail(`${key}: index ${i} points outside the mesh`)
    }
  }
  assert.equal(offset, data.length, 'Unexpected trailing geometry data')
  return boxes
}

test('geometry, sides and descriptions match the viewer data format', () => {
  checkMetadata()
  assert.ok(hasText(bytes), 'Missing geometry payload')
  const compressed = Buffer.from(bytes, 'base64')
  assert.ok(compressed.toString('base64') === bytes, 'Invalid base64 geometry payload')
  checkStream(gunzipSync(compressed))
})

test('published chunks cover all sides, layers and exact source bounds', () => {
  const { source, boxes, chunks } = require('../assets/manifest.json')
  const sha = (data) => createHash('sha256').update(data).digest('hex')
  const read = (file) => readFileSync(join(__dirname, '..', file))
  assert.equal(source.geometrySha256, sha(read('src/geometry.json')))
  assert.equal(source.descriptionsSha256, sha(read('src/descriptions.json')))
  assert.equal(meta.length, 748)
  assert.deepEqual(boxes, checkStream(gunzipSync(Buffer.from(bytes, 'base64'))))
  assert.deepEqual(Object.keys(chunks).sort(), ['extra', 'inner', 'shell'])
  assert.deepEqual(
    readdirSync(join(__dirname, '../assets'))
      .filter((name) => /^geo-.*\.bin$/.test(name))
      .sort(),
    Object.values(chunks)
      .map((c) => c.file.slice(7))
      .sort(),
  )
  const seen = new Set(),
    sides = new Set()
  for (const [name, c] of Object.entries(chunks)) {
    assert.equal(c.rows.length, { shell: 236, inner: 156, extra: 356 }[name])
    assert.equal(c.file, 'assets/geo-' + name + '.' + c.compressedSha256.slice(0, 8) + '.bin')
    const compressed = read(c.file),
      raw = gunzipSync(compressed)
    assert.equal(compressed.length, c.compressedBytes)
    assert.equal(raw.length, c.rawBytes)
    assert.equal(sha(compressed), c.compressedSha256)
    assert.equal(sha(raw), c.rawSha256)
    const rows = c.rows.map(([i, n, m]) => {
      assert.ok(Number.isInteger(i) && meta[i] && !seen.has(i), 'invalid or duplicated row ' + i)
      seen.add(i)
      const [key, en, side, v, count, pair] = meta[i]
      assert.ok(Number.isInteger(n) && n > 0 && n <= v)
      assert.ok(Number.isInteger(m) && m > 0 && m % 3 === 0 && m <= count)
      if (count <= 15000) assert.deepEqual([n, m], [v, count])
      assert.equal(name, ['shell', 'inner', 'inner', 'shell', 'extra', 'extra'][descriptions[key][2]])
      for (const s of pair ? [1, -1] : [side]) {
        assert.ok(!sides.has(key + ':' + s))
        sides.add(key + ':' + s)
      }
      return [key, en, side, n, m, pair]
    })
    assert.deepEqual(
      checkStream(raw, rows),
      c.rows.map(([i]) => boxes[i]),
    )
  }
  assert.equal(seen.size, meta.length)
  assert.equal(sides.size, 1373)
  for (const k of Object.keys(descriptions)) {
    assert.ok(sides.has(k + ':0') || (sides.has(k + ':1') && sides.has(k + ':-1')), k)
  }
})
