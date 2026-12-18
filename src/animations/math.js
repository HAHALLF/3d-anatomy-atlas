// Centimetres, Y up. The canonical subject faces +Z, right limbs at -X.
const X = [1, 0, 0],
  Y = [0, 1, 0],
  Z = [0, 0, 1],
  I = [0, 0, 0, 1]
const add = (a, b) => a.map((v, i) => v + b[i]),
  mul = (a, k) => a.map((v) => v * k),
  sub = (a, b) => add(a, mul(b, -1))
const mix = (a, b, k) => add(a, mul(sub(b, a), k)),
  dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0)
const unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1))
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x]
const quat = (a, b) => [
  ...add(cross(a, b), add(mul(a.slice(0, 3), b[3]), mul(b.slice(0, 3), a[3]))),
  a[3] * b[3] - dot(a.slice(0, 3), b),
]
const rotate = (q, p) => add(p, mul(cross(q, add(cross(q, p), mul(p, q[3]))), 2))
const axis = (v, r) => [...mul(v, Math.sin(r / 2)), Math.cos(r / 2)]
const euler = (x = 0, y = 0, z = 0) => quat(axis(Z, z), quat(axis(Y, y), axis(X, x)))
function along(a, b) {
  const n = unit(sub(b, a))
  // atan2 retains the small transverse component close to the antipode.
  const radial = Math.hypot(n[0], n[2])
  return axis(radial ? [n[2] / radial, 0, -n[0] / radial] : X, Math.atan2(radial, n[1]))
}
function ik(root, l1, l2, target, pole) {
  const delta = sub(target, root),
    length = Math.hypot(...delta)
  const dir = length ? unit(delta) : Y
  const d = Math.max(1e-7, Math.abs(l1 - l2), Math.min(length, l1 + l2))
  const h = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  let bend = sub(pole, mul(dir, dot(pole, dir)))
  if (Math.hypot(...bend) < 1e-7) bend = cross(dir, Math.abs(dir[0]) < 0.8 ? X : Y)
  const mid = add(root, add(mul(dir, h), mul(unit(bend), Math.sqrt(Math.max(0, l1 * l1 - h * h)))))
  const end = add(root, mul(dir, d))
  return { mid, end, upper: along(root, mid), lower: along(mid, end) }
}
function smooth(t) {
  t = Math.max(0, Math.min(1, t))
  return t * t * (3 - 2 * t)
}
function sample(keys, t) {
  for (let i = 1; i < keys.length; i++) {
    const [a, v] = keys[i - 1],
      [b, w] = keys[i]
    if (t <= b) return v + (w - v) * smooth((t - a) / (b - a))
  }
  return keys.at(-1)[1]
}
function spec(id, rig, yaw, pitch, target, span, highlight, props, pose, sequence = 'two') {
  const bird = sequence === 'bird',
    cat = sequence === 'cat'
  const phaseTimes = bird
    ? [0, 0.22, 0.72]
    : cat
      ? [0, 0.26, 0.74]
      : sequence === 'two'
        ? [0, 0.52]
        : [0, 0.29, 0.55]
  const keys = bird
    ? [
        [0, 0],
        [0.19, 1],
        [0.26, 1],
        [0.46, 0],
        [0.5, 0],
        [0.69, -1],
        [0.76, -1],
        [0.96, 0],
        [1, 0],
      ]
    : cat
      ? [
          [0, 0],
          [0.22, 1],
          [0.3, 1],
          [0.5, 0],
          [0.7, -1],
          [0.78, -1],
          [1, 0],
        ]
      : sequence === 'two'
        ? [
            [0, 0],
            [0.04, 0],
            [0.47, 1],
            [0.6, 1],
            [0.98, 0],
            [1, 0],
          ]
        : [
            [0, 0],
            [0.05, 0],
            [0.29, sequence === 'hold' ? 1 : sequence === 'late' ? 0.18 : 0.58],
            [0.49, 1],
            [0.61, 1],
            [0.97, 0],
            [1, 0],
          ]
  return {
    id,
    rig,
    camera: { yaw, pitch, target, span, distance: span * 3 },
    duration: bird ? 5.2 : phaseTimes.length === 3 ? 4.9 : 4.3,
    previewT: bird ? 0.22 : phaseTimes.at(-1),
    phaseTimes,
    highlight: highlight.split(' '),
    props: props ? props.split(' ') : [],
    timeline: { keys, pose, sequence },
  }
}
const swap = (k) => k.replace(/^(R|L)(?=[A-Z])/, (c) => (c === 'R' ? 'L' : 'R'))
const reflect = ([x, y, z]) => [-x, y, z],
  reflectQ = ([x, y, z, w]) => [x, -y, -z, w]
function mirrorPose(p) {
  const transform = (o) => ({ ...o, p: reflect(o.p), q: reflectQ(o.q) })
  return {
    ...p,
    side: -p.side,
    camera: { ...p.camera, yaw: -p.camera.yaw, target: reflect(p.camera.target) },
    joints: Object.fromEntries(Object.entries(p.joints).map(([k, v]) => [swap(k), transform(v)])),
    bones: p.bones.map(([a, b, l]) => [swap(a), swap(b), l]),
    props: p.props.map((o) => ({ ...transform(o), name: swap(o.name) })),
    highlight: p.highlight.map(swap),
  }
}
function evaluateExercise(s, t, side = 1) {
  const { keys, pose, sequence } = s.timeline
  const v = sample(keys, t)
  let phase = s.phaseTimes.findLastIndex((a) => a <= t)
  if (sequence === 'bird') phase = Math.abs(v) < 0.05 ? 0 : v > 0 ? 1 : 2
  const frame = {
    side: 1,
    camera: s.camera,
    phase,
    amount: v,
    intensity: 0.38 + 0.62 * Math.abs(v),
    joints: {},
    bones: [],
    props: [],
    highlight: s.highlight,
  }
  const joint = (name, p, q = I) => {
    frame.joints[name] = { p, q }
    return p
  }
  const link = (a, b, p, length) => {
    const j = frame.joints[a]
    j.q = along(j.p, p)
    frame.bones.push([a, b, length])
    return joint(b, p)
  }
  function shape(name, kind, p, size, color, q = I) {
    frame.props.push({ name, kind, p, size, color, q })
  }
  function rod(name, a, b, r, c) {
    shape(name, 'cylinder', mix(a, b, 0.5), [r, Math.hypot(...sub(a, b)), r], c, along(a, b))
  }
  pose({ s, t, v, frame, joint, link, shape, rod })
  return side === -1 ? mirrorPose(frame) : frame
}
module.exports = {
  X,
  Y,
  Z,
  I,
  add,
  mul,
  sub,
  mix,
  unit,
  dot,
  cross,
  quat,
  rotate,
  axis,
  euler,
  along,
  ik,
  smooth,
  sample,
  spec,
  mirrorPose,
  evaluateExercise,
}
