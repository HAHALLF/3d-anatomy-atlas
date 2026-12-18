const { Z, add, mul, mix, euler, rotate, spec } = require('./math')
const definitions = [
  ['wrist-flexors-stretch', 'Flexor', -1.38, -1.03],
  ['wrist-extensors-stretch', 'Extensor', -1.34, 1.1],
  ['supported-wrist-flexion', 'Flexor', -0.82, -1.26, 'dumbbells'],
  ['supported-wrist-extension', 'Extensor', -0.84, -0.92, 'dumbbells'],
  ['finger-spread', 'Finger', 2.98, 0],
  ['thumb-slide', 'Thumb', 2.94, 0],
  ['band-finger-spread', 'Finger', 2.93, 0, 'loop'],
  ['thumb-putty', 'Thumb', 2.83, 0, 'putty'],
]
const bone = 0xdce6e7,
  jointColor = 0x9ab3b6,
  amber = 0xe89043
module.exports = definitions.map(([id, region, yaw, bend, prop]) => {
  const up = id === 'supported-wrist-flexion',
    weight = prop === 'dumbbells'
  const length = bend ? 24 : 11
  function pose({ v, joint, link, shape, rod }) {
    const angle = (up ? 0.53 : 0) + bend * v,
      q = euler(angle)
    const wrist = joint(
      'RWrist',
      [0, bend ? 2.5 : 1.55, 0],
      euler(up ? -angle : angle, 0, up ? Math.PI : 0),
    )
    const at = (x, y, z) => add(wrist, rotate(q, [up ? -x : x, up ? -y : y, z]))
    const oval = (key, p, size, c, rot = q) => shape(key, 'sphere', p, size, c, rot)
    shape('table', 'box', [0, -0.65, bend ? -14 : 5], [22, 1.3, bend ? 25 : 34], 0xbcdbda)
    oval('RForearm', [0, 2.7, -length / 2], [3.45, 2.72, length / 2 + 1], bone, euler())
    rod('RForearm', [0, 2.55, -length], [0, bend ? 2.5 : 1.8, 0], bend ? 2.38 : 1.78, bone)
    oval('RWrist', wrist, [2.64, 1.6, 2], jointColor)
    oval('RPalm', at(0, 0, 4.6), [4.25, 1.54, 5.65], bone)
    oval(
      'R' + region,
      bend
        ? id === 'wrist-flexors-stretch'
          ? [-2.5, 1.61, -10]
          : [0, 4.95, -10]
        : region === 'Thumb'
          ? at(2.6, 0.72, 4)
          : at(0, 1, 7),
      bend
        ? id === 'wrist-flexors-stretch'
          ? [0.85, 1.1, 8]
          : [1.7, 0.6, 8]
        : region === 'Thumb'
          ? [1.45, 0.65, 2.45]
          : [3.2, 0.65, 1.75],
      'active',
      bend ? euler() : q,
    )
    const band = []
    for (let i = 0; i < 5; i++) {
      const thumb = i === 4,
        k = 'RDigit' + i
      let p = joint(
        k + 'Base',
        thumb ? at(2.6, bend ? 0 : -0.46, 3) : at(2.91 - i * 1.88, -0.42, 8.7 - (i === 3 ? 0.8 : 0)),
      )
      let last = k + 'Base'
      const spread = thumb
        ? id === 'thumb-slide'
          ? 0.24 + 0.91 * v
          : prop === 'putty'
            ? 1.05 - 0.67 * v
            : 0.75
        : region === 'Finger'
          ? (1.28 - i) * 0.23 * v
          : 0
      const lengths = thumb ? [2.4, 2.6, 2.1] : [3.95, 2.5, 1.9].map((n) => n * [0.95, 1, 0.91, 0.77][i])
      for (const [j, l] of lengths.entries()) {
        const curl = weight ? (thumb ? 0.64 : [1, 2.43, 3.78][j]) : thumb ? 0 : 0.025
        const direction = rotate(q, rotate(euler(up ? -curl : curl, up ? -spread : spread), Z))
        const next = add(p, mul(direction, l)),
          name = k + (thumb ? ['CMC', 'MCP', 'IP'] : ['MCP', 'PIP', 'DIP'])[j]
        link(last, name, next, l)
        const r = (thumb ? 1 : 0.88) - j * 0.09
        rod(name, p, next, r, bone)
        oval(name, next, [r, r, r], j === 2 ? bone : jointColor)
        if (!j && !thumb) band.push(mix(p, next, 0.72))
        if (thumb && j === 1 && prop === 'putty') {
          const center = mix(next, at(3.55, -0.2, 8), 0.5)
          oval('putty', center, [2.05 - 1.04 * v, 1.2 + 0.1 * v, 1.72 + 0.33 * v], amber)
        }
        last = name
        p = next
      }
    }
    if (prop === 'loop') {
      const a = add(band[0], [1, 0, 0]),
        b = add(band[3], [-1, 0, 0])
      for (const sign of [-1, 1]) {
        const dy = [0, 0.87 * sign, 0]
        rod('loop', add(a, dy), add(b, dy), 0.37, amber)
        const end = sign === 1 ? a : b
        rod('loop', add(end, dy), add(end, mul(dy, -1)), 0.37, amber)
      }
    }
    if (weight) {
      rod('dumbbell', at(-7, -1.57, 8.7), at(7, -1.57, 8.7), 1.08, 0x658992)
      for (const sign of [-1, 1])
        rod('plate', at(sign * 5, -1.57, 8.7), at(sign * 7.8, -1.57, 8.7), 3.36, 0x35535e)
    }
  }
  return spec(
    id,
    'hand',
    yaw,
    bend ? 0.36 : 1.17,
    [0, 2, bend ? -3 : 5],
    bend ? 40 : 34,
    'R' + region,
    'table' + (prop ? ' ' + prop : ''),
    pose,
  )
})
