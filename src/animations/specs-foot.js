const { Z, add, mul, mix, euler, rotate, spec } = require('./math')
const definitions = [
  ['toe-arch-stretch', -1.12, 0.35, 'thigh hand'],
  ['band-ankle-flex', -1.24, 0.3, 'band'],
  ['arch-ball-roll', -1.34, 0.21, 'ball'],
  ['foot-towel-curl', -1, 0.41, 'towel'],
  ['toe-fan', -0.12, 1.26, ''],
]
module.exports = definitions.map(([id, yaw, pitch, props]) => {
  const band = props === 'band',
    roll = props === 'ball',
    stretch = id === 'toe-arch-stretch',
    towel = props === 'towel'
  function pose({ v, joint, link, shape, rod }) {
    const bone = 0xdce6e7,
      orange = 0xe48c3b
    const oval = (n, p, size, c, q) => shape(n, 'sphere', p, size, c, q)
    const q = euler(band ? -0.45 - 0.76 * v : stretch ? -0.4 : 0)
    const heel = joint(
      'RHeel',
      [
        0,
        stretch ? 12 : roll ? 3.48 + 3.4 * Math.sqrt(1 - ((5 * v - 4) / 9.8) ** 2) : 3.2,
        roll ? 6 - 10 * v : 0,
      ],
      q,
    )
    const at = (x, y, z) => add(heel, rotate(q, [x, y, z]))
    const ankle = joint('RAnkle', at(0, 3.3, 1))
    const shin = joint('RShin', add(ankle, band ? [0, 3, -21] : stretch ? [-14, 9, -8] : [0, 17, -2]))
    rod('RShin', ankle, shin, 3.7, bone)
    oval('RAnkle', ankle, [4, 4, 4], 0x9ab3b6)
    oval('RHeel', heel, [3.65, 3.2, 4], bone)
    oval('RArch', at(0, 0.52, 8), [4.1, 3.4, 9.8], bone, q)
    oval('RForefoot', at(0, towel ? -0.13 : -0.61, 15), [5.4, 2.6, 4.68], bone, q)
    if (band) rod('RTibialis', add(ankle, [-2, 3, -1]), add(shin, [-2, 3, 2]), 1.3, 'active')
    else {
      oval('RArch', at(-3.12, 0.44, 8), [1.22, 1.94, 6.84], 'active', q)
      if (id === 'toe-fan') oval('RArch', at(3.65, 0, 10), [1.4, 1.7, 6.7], 'active', q)
    }
    if (!stretch) shape('floor', 'box', [0, -0.52, 10], [27, 1, band ? 48 : 36], 0xbadbd8)
    if (stretch) {
      rod('LThigh', [-10, 2, 0], [10, 2, 0], 6.8, 0x93abb3)
      oval('LHand', at(0, -5.5, 21), [5, 2.4, 4], 0xc7d6d8, q)
    }
    for (let i = 0; i < 5; i++) {
      const k = 'RToe' + i,
        x = [3.64, 1.35, -0.54, -2.29, -3.89][i],
        r = i === 0 ? 1.28 : 1.04 - i * 0.068
      let p = joint(k, at(x, -1.72 + (towel ? 0.54 : 0), 17.53 - 0.46 * i))
      let last = k
      for (let j = 0; j < 2; j++) {
        const angle = stretch ? -0.81 * v : towel ? (j ? 1.47 : -0.58) * v : 0
        const l = (i === 0 ? 3.15 : 3.21 - 0.32 * i) * (j ? 0.75 : 1)
        const dir = rotate(q, rotate(euler(angle, props ? 0 : (2 - i) * 0.247 * v), Z))
        const end = add(p, mul(dir, l)),
          name = k + (j ? 'Tip' : 'Middle')
        link(last, name, end, l)
        rod(name, p, end, r, bone)
        oval(name, end, [r, r, r], j ? bone : 0x9ab3b6)
        if (stretch && !j) rod('LFinger', at(x, -5, 22), add(end, [0, -1.7, 0]), 0.81, 0xc7d6d8)
        p = end
        last = name
      }
    }
    if (band) {
      for (const d of [-1, 1]) {
        const a = at(5.31 * d, 0, 15),
          b = [3 * d, 4, 31]
        rod('band', a, b, 0.52, orange)
        rod('anchor', [3 * d, 0, 31], b, 0.81, 0x53747c)
        for (const sign of [-1, 1]) rod('band', a, at(0, sign * 3.56, 15), 0.55, orange)
      }
    }
    if (roll) {
      const p = [0, 2, 10 - 5 * v]
      oval('ball', p, [2, 2, 2], 0xb1bf42)

      for (let i = 0; i < 12; i++) {
        const edge = (n) => add(p, rotate(euler(-2.5 * v + (n * Math.PI) / 6), [-1.58, 1.2, 0]))
        rod('seam', edge(i), edge(i + 1), 0.12, 0xf7f9d5)
      }
    }
    if (towel) {
      let p = [0, 0.26, 13]
      for (let i = 1; i <= 16; i++) {
        const next = [0, 0.26 + (i % 2 && i >= 7 ? 1.36 * v : 0), 13 + i * (1.14 - 0.37 * v)]
        const dz = next[2] - p[2],
          dy = next[1] - p[1]
        shape(
          'towel',
          'box',
          mix(p, next, 0.5),
          [15, 0.43, Math.hypot(dz, dy) + 0.12],
          i % 2 ? 0xd99d68 : 0xefbb86,
          euler(-Math.atan2(dy, dz)),
        )
        p = next
      }
    }
  }
  return spec(id, 'foot', yaw, pitch, [0, 10, 10], 40, band ? 'RTibialis' : 'RArch', props, pose)
})
