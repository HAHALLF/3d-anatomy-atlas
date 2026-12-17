// Regenerate geometry from Anatomy Digital v1.0 full GLB (CC BY-SA 4.0).
const fs = require('fs'),
  zlib = require('zlib'),
  T = require('three'),
  { MeshoptSimplifier } = require('meshoptimizer')
const root = process.argv[2],
  all = []
const { createHash } = require('node:crypto')
// Mesh IDs depend on GLB node order. Repacking an unverified release can silently
// associate the right descriptions with the wrong anatomy.
const hashes = {
  '01_skeletal': '5b408f35802df667bed7157510eaa99e09e762336be83f86aebb5844691ba1a9',
  '03_joints': '0ab2e5897a0d1cc788a7f19b673b72bbe50ce9c47b4a0fbf840e5ea6f1cf53ed',
  '04_muscles': '2d8364e6062d6e772c079ecf7e1fbe6e252a52fcce4a6897758c8eae266e804e',
}
async function pack() {
  if (!root) throw Error('Usage: npm run pack:models -- <path-to-full-glb-models-directory>')
  await MeshoptSimplifier.ready
  const kneeJoints = [
    'Anterior cruciate ligament',
    'Posterior cruciate ligament',
    'Lateral meniscus',
    'Medial meniscus',
    'Fibular collateral ligament',
    'Superficial part of tibial collateral ligament',
    'Deep part of tibial collateral ligament',
    'Transverse ligament of knee',
  ]
  for (const file of ['01_skeletal', '04_muscles', '03_joints']) {
    const bone = file.startsWith('01')
    const b = fs.readFileSync(root + '/' + file + '.glb')
    if (createHash('sha256').update(b).digest('hex') !== hashes[file]) {
      throw Error('Unexpected ' + file + '.glb. Check the Anatomy Digital v1.0 Full GLB files and IDs.')
    }
    const len = b.readUInt32LE(12),
      d = JSON.parse(b.subarray(20, 20 + len))
    function get(i) {
      let a = d.accessors[i],
        v = d.bufferViews[a.bufferView],
        typ = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[
          a.componentType
        ]
      if (v.byteStride) throw Error('unexpected stride')
      return new typ(
        b.buffer,
        b.byteOffset + 28 + len + (v.byteOffset || 0) + (a.byteOffset || 0),
        a.count * { VEC3: 3, SCALAR: 1 }[a.type],
      )
    }
    // Three side suffixes in the source joint file disagree with the mesh coordinates.
    if (file === '03_joints')
      for (const n of d.nodes) {
        if (n.name === 'Intra-articular ligament of head of rib') n.name += '.l'
        if (n.name === 'Ulnopisiform ligament') n.name += '.r'
        if (n.name.startsWith('Lateral temporomandibular ligament.'))
          n.name = n.name.slice(0, -1) + (n.name.endsWith('r') ? 'l' : 'r')
      }
    const names = [...new Set(d.nodes.map((n) => n.name.replace(/\.[lr]$/, '')))]
    for (const n of d.nodes) {
      if (n.name.endsWith('.g')) continue
      const name = n.name.replace(/\.[lr]$/, ''),
        num = names.indexOf(name)
      const joint = file === '03_joints'
      if (n.rotation || n.scale || n.matrix || n.children) throw Error(n.name)
      const offset = n.translation || [0, 0, 0]
      const side = n.name.endsWith('.r')
        ? 1
        : n.name.endsWith('.l') || name === 'Iliocostalis colli muscle'
          ? -1
          : 0
      const key = joint
        ? kneeJoints.includes(name)
          ? 'j' + kneeJoints.indexOf(name)
          : 'l' + num
        : (bone ? 'b' : 'm') + num
      const g = { key, name, side, pos: [], idx: [], t: [] },
        ids = new Map()
      for (const p of d.meshes[n.mesh].primitives) {
        const pos = get(p.attributes.POSITION),
          idx = get(p.indices),
          material = d.materials[p.material]?.name,
          tm = material == 'Tendon' ? 1 : material == 'Cartilage' ? 2 : 0
        const map = []
        for (let a = 0; a < pos.length; a += 3) {
          const xyz = [
            -(pos[a] + offset[0]) * 1000,
            (pos[a + 1] + offset[1]) * 1000 - 855,
            -(pos[a + 2] + offset[2]) * 1000,
          ].map((v) => Math.round(v * 32))
          const id = xyz.join(',')
          if (!ids.has(id)) {
            ids.set(id, g.t.length)
            g.pos.push(...xyz)
            g.t.push(tm)
          }
          map.push(ids.get(id))
        }
        for (let a of idx) g.idx.push(map[a])
      }
      if (g.t.length > 5200) {
        let [simp] = MeshoptSimplifier.simplify(
          new Uint32Array(g.idx),
          new Float32Array(g.pos),
          3,
          30000,
          0.0012,
        )
        g.idx = simp
      }
      const verts = new Map(),
        pos = [],
        t = []
      g.idx = Array.from(g.idx, (i) => {
        if (!verts.has(i)) {
          verts.set(i, t.length)
          t.push(g.t[i])
          pos.push(...g.pos.slice(i * 3, i * 3 + 3))
        }
        return verts.get(i)
      })
      g.pos = pos
      g.t = t
      if (!t.length || t.length >= 65535) throw Error(key)
      // Store a reflected pair once if the source geometry is symmetrical.
      if (side === -1) {
        const other = d.nodes.find((q) => q.name === name + '.r')
        if (
          other &&
          !['Parietal bone', 'Iliopsoas fascia', 'Iliopectineal arch'].includes(name) &&
          !(joint && [45, 76, 181, 194, 195, 232].includes(num))
        ) {
          g.reflected = true
        }
      }
      all.push(g)
    }
  }
  const solids = all.filter((g) => !g.reflected)
  for (const g of solids) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(g.pos, 3))
    geo.setIndex(g.idx)
    geo.computeVertexNormals()
    g.norm = geo.attributes.normal.array
    g.ao = new Float32Array(g.t.length)
    g.weight = new Float32Array(g.t.length)
    g.l =
      g.key[0] === 'b'
        ? 3
        : /^[jl]/.test(g.key) && !/capsule/i.test(g.name)
          ? 2.5
          : /bursa|sheath|fascia(?!e)|retinaculum|[Aa]poneurosis|septum|tract|ligament|capsule/i.test(
                g.name,
              )
            ? -1
            : /trapezius|deltoid|dorsi|platysma|vastus (medialis|lateralis)|gastrocnemius|biceps|triceps|rectus (abdominis|femoris)|pectoral.*major|external abdominal|gluteus maximus|sartorius|sternocleidomastoid|tibialis anterior/i.test(
                  g.name,
                )
              ? 0
              : /rotatores|interspinal|longissimus|iliocostal|quadratus lumborum|multifidus|transversus|profundus|posterior (inferior|superior)/i.test(
                    g.name,
                  )
                ? 2
                : 1
  }
  console.log(
    'meshes',
    all.length,
    'stored',
    solids.length,
    'verts',
    solids.reduce((s, g) => s + g.t.length, 0),
  )

  // Bake soft contact shading with a progressive depth buffer per layer.
  const width = 1900,
    D = new Float32Array(width * width),
    N = 32,
    P = new Float32Array(200000)
  for (let v = 0; v < N; v++) {
    let y = (2 * (v + 0.5)) / N - 1,
      z = Math.sqrt(1 - y * y),
      c = Math.cos(2.399963 * v),
      s = Math.sin(2.399963 * v)
    D.fill(-10000)
    for (const l of [3, 2.5, 2, 1, 0, -1]) {
      const sub = solids.filter((g) => g.l === l)
      for (const g of sub) {
        const a = g.pos,
          q = g.idx
        for (let i = 0; i < a.length; i += 3) {
          const r = s * a[i] + c * a[i + 2]
          P[i] = 950 + (c * a[i] - s * a[i + 2]) / 32
          P[i + 1] = 950 + (z * a[i + 1] - y * r) / 32
          P[i + 2] = (y * a[i + 1] + z * r) / 32
        }
        if (!g.screen) g.screen = new Float32Array(a.length)
        g.screen.set(P.subarray(0, a.length))
        for (let i = 0; i < q.length; i += 3) {
          const A = 3 * q[i],
            B = 3 * q[i + 1],
            C = 3 * q[i + 2],
            x0 = P[A],
            y0 = P[A + 1],
            z0 = P[A + 2],
            x1 = P[B],
            y1 = P[B + 1],
            x2 = P[C],
            y2 = P[C + 1]
          const det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
          if (det < 0.0001) continue
          let minX = Math.ceil(Math.min(x0, x1, x2)),
            maxX = Math.max(x0, x1, x2),
            minY = Math.ceil(Math.min(y0, y1, y2)),
            maxY = Math.max(y0, y1, y2)
          for (let iy = minY; iy <= maxY; iy++)
            for (let ix = minX; ix <= maxX; ix++) {
              const dx = ix - x0,
                dy = iy - y0,
                u = dx * (y2 - y0) - dy * (x2 - x0),
                w = dy * (x1 - x0) - dx * (y1 - y0)
              if (u < 0 || w < 0 || u + w > det) continue
              const t = z0 + (u * (P[B + 2] - z0) + w * (P[C + 2] - z0)) / det
              const pix = iy * width + ix
              if (D[pix] < t) D[pix] = t
            }
        }
      }
      for (const g of sub) {
        const a = g.screen,
          n = g.norm
        for (let i = 0, j = 0; i < a.length; i += 3, j++) {
          const dot = (s * n[i] + c * n[i + 2]) * z + n[i + 1] * y
          if (dot <= 0) continue
          const depth = D[Math.round(a[i]) + Math.round(a[i + 1]) * width] - a[i + 2]
          g.weight[j] += dot
          if (depth > 1.0 / Math.max(0.3, dot))
            g.ao[j] += dot * (0.4 + 0.6 * Math.max(0, 1 - depth / 65))
        }
      }
    }
  }
  const chunks = [],
    meta = []
  for (const g of solids) {
    const n = g.t.length
    const data = Buffer.alloc(12 * n + 4 * g.idx.length)
    let ofs = 0
    function write(d) {
      let v = (d << 1) ^ (d >> 31)
      while (v > 127) {
        data[ofs++] = (v & 127) | 128
        v >>>= 7
      }
      data[ofs++] = v
    }
    for (let c = 0; c < 3; c++) {
      let prev = 0
      for (let i = c; i < n * 3; i += 3) {
        write(g.pos[i] - prev)
        prev = g.pos[i]
      }
    }
    for (let i = 0; i < n; i++)
      data[ofs++] = Math.round(255 * (1 - (0.68 * g.ao[i]) / (g.weight[i] || 1)))
    for (let i = 0; i < n; i++) data[ofs++] = g.t[i]
    let prev = 0
    for (let x of g.idx) {
      write(x - prev)
      prev = x
    }
    const pair = all.some((q) => q.key === g.key && q.reflected)
    chunks.push(data.subarray(0, ofs))
    meta.push([g.key, g.name, g.side, n, g.idx.length, pair])
  }
  if (meta.reduce((s, row) => s + 1 + Number(row[5]), 0) !== all.length) throw Error('missing side')
  const pack = zlib.gzipSync(Buffer.concat(chunks), { level: 9 })
  fs.writeFileSync(
    __dirname + '/geometry.json',
    JSON.stringify({ meta, bytes: pack.toString('base64') }),
  )
  console.log('pack bytes', pack.length)
}
pack().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
