const { X, Y, Z, add, mul, mix, rotate, quat, euler, ik, smooth, spec, along } = require('./math')
const { sin, cos, sqrt, PI } = Math
const half = PI / 2
// Camera angles, active regions, equipment and timing profile.
const definitions = [
  ['levator', -2.82, 0.23, 'neck trap', 'chair'],
  ['tilt', 3.14, 0.1, 'trap neck', 'chair'],
  ['neck-flexion', -1.43, 0.1, 'neck', 'chair'],
  ['chin-retraction', -1.52, 0.09, 'neck', 'chair'],
  ['neck-front-press', -1.25, 0.12, 'anteriorNeck', 'chair forceArrows'],
  ['neck-back-press', -1.84, 0.12, 'neck', 'chair forceArrows'],
  ['reach', -1.95, 0.23, 'back'],
  ['cross', -0.27, 0.2, 'shoulder'],
  ['triceps-stretch', -2.85, 0.14, 'triceps'],
  ['biceps-stretch', -1.88, 0.19, 'biceps'],
  ['bicep-curl', -0.84, 0.16, 'biceps', 'dumbbells'],
  ['dumbbell-overhead-tricep-extension', -1.04, 0.12, 'triceps', 'chair dumbbells'],
  ['band-pull-apart', -0.25, 0.31, 'back shoulder', 'band', 'three'],
  ['banded-row', -0.98, 0.33, 'back lat', 'band', 'three'],
  ['rotation', -0.35, 0.75, 'cuff', 'band'],
  ['face-pull', -2.43, 0.42, 'shoulder back', 'cable', 'three'],
  ['one-arm-dumbbell-row', -1.1, 0.43, 'lat biceps', 'bench dumbbells', 'three'],
  ['prone-t-raise', -0.62, 0.85, 'back shoulder', 'bench', 'three'],
  ['lateral-raise', -0.47, 0.16, 'shoulder', 'dumbbells'],
  ['doorway-chest-stretch', -0.47, 0.23, 'chest', 'doorway'],
  ['side-reach', -0.22, 0.12, 'core lat'],
  ['wall-push-up', -1.26, 0.14, 'chest triceps', 'wall'],
  ['straight-calf-wall', -1.36, 0.16, 'calf', 'wall'],
  ['bent-calf-wall', -1.36, 0.16, 'soleus', 'wall'],
  ['supported-calf-raise', -1.84, 0.13, 'calf', 'wall'],
  ['standing-hamstring-curl', -1.91, 0.18, 'hamstring', 'chair'],
  ['standing-quad-stretch', -0.83, 0.17, 'quad', 'wall', 'three'],
  ['bodyweight-squat', -0.95, 0.18, 'quad glute'],
  ['seated-heel-slide', -1.29, 0.2, 'quad', 'chair'],
  ['seated-knee-relax', -1.27, 0.18, 'hamstring', 'chair lowStool'],
  ['seated-knee-extend', -1.16, 0.17, 'quad', 'chair'],
  ['quad-setting', -1.28, 0.22, 'quad', 'mat towelRoll forceArrows'],
  ['butterfly-stretch', -0.12, 0.46, 'inner', 'mat'],
  ['kneeling-hip-flexor-stretch', -1.29, 0.16, 'flexor', 'mat', 'three'],
  ['knee-to-chest', -1.28, 0.32, 'glute', 'mat'],
  ['supine-hamstring', -1.35, 0.27, 'hamstring', 'mat'],
  ['glute-bridge', -1.31, 0.24, 'glute core', 'mat'],
  ['clamshell', 1.35, 0.46, 'glute', 'mat', 'late'],
  ['side-lying-hip-abduction', 1.41, 0.27, 'glute', 'mat', 'hold'],
  ['side-lying-adduction', -1.41, 0.29, 'inner', 'mat'],
  ['bird-dog', -1.29, 0.28, 'lumbar glute', 'mat', 'bird'],
  ['cat-cow-stretch', -1.38, 0.16, 'back core', 'mat', 'cat'],
  ['childs-pose', -1.22, 0.31, 'lat back', 'mat', 'three'],
  ['plank', -1.14, 0.26, 'core', 'mat'],
  ['knee-push-up', -1.12, 0.3, 'chest triceps', 'mat', 'three'],
]
const bilateral = new Set(
  'neck-flexion chin-retraction neck-front-press neck-back-press reach biceps-stretch bicep-curl dumbbell-overhead-tricep-extension band-pull-apart banded-row face-pull prone-t-raise lateral-raise doorway-chest-stretch wall-push-up supported-calf-raise bodyweight-squat butterfly-stretch glute-bridge bird-dog cat-cow-stretch childs-pose plank knee-push-up'.split(
    ' ',
  ),
)
const slate = 0x53747c,
  pad = 0x84b2b7,
  orange = 0xe18440,
  steel = 0x35535e
function body({ s, v, joint, link, shape, rod, frame }) {
  const { id, props } = s,
    has = (p) => props.includes(p)
  const box = (name, p, size, c = pad, q) => shape(name, 'box', p, size, c, q)
  const ball = (name, p, r, c) => shape(name, 'sphere', p, [r, r, r], c)
  const line = (a, b) => rod('band', a, b, 1.05, orange)
  const weight = (name, p, dir) => {
    const at = (f) => add(p, mul(dir, f))
    rod(name, at(-11), at(11), 1.6, slate)
    for (const k of [-1, 1]) rod(name + 'Plate', at(7 * k), at(12 * k), 5.6, steel)
  }
  function arrows(p, d) {
    for (const k of [-1, 1]) {
      const at = (n) => add(p, mul(d, n * k)),
        offset = 14 - 5 * v
      rod('force', at(offset), at(offset + 10), 1.2 + v * 0.8, orange)
      shape('force', 'cone', at(offset - 2), [3.6, 6, 3.6], orange, along(at(1), p))
    }
  }
  const seated = has('chair') && id !== 'standing-hamstring-curl'
  const overhead = id === 'dumbbell-overhead-tricep-extension'
  let hip = [0, seated ? 50 : 94, 0],
    torso = euler(),
    head = euler(),
    chinline = 0,
    bow = 0
  const lean = (x) => euler(x)
  const sagittal = (a, l = 1) => [0, l * cos(a), l * sin(a)]
  const step = (a, d, l) => add(a, mul(d, l))
  const benchRow = id === 'one-arm-dumbbell-row'
  const calf = id.endsWith('calf-wall'),
    straight = id === 'straight-calf-wall'
  const sideLying = id.startsWith('side-lying') || id === 'clamshell',
    adduct = id === 'side-lying-adduction'
  const floor = ['cat-cow-stretch', 'bird-dog', 'childs-pose'].includes(id)
  const child = id === 'childs-pose',
    cat = id === 'cat-cow-stretch'
  const squat = id === 'bodyweight-squat'
  const wallZ = calf ? 65 : id === 'wall-push-up' ? 69 : 53
  if (has('chair')) {
    const z = seated ? 0 : 38
    box('chair', [0, 39, z + 9], [46, 5, 43])
    for (const x of [-19, 19])
      for (const dz of [-9, 27]) box('chair', [x, 19, z + dz], [3, 38, 3], slate)
    box('chair', [0, 69, z - 11], [44, 38, 3], pad)
    for (const x of [-19, 19]) box('chair', [x, 45, z - 11], [3, 15, 3], slate)
  }
  if (has('bench')) {
    const x = benchRow ? 14 : 0,
      y = benchRow ? 42 : 53
    box('bench', [x, y - 3, 2], [30, 6, 88], slate)
    for (const z of [-32, 36]) box('bench', [x, (y - 6) / 2, z], [24, y - 6, 5])
  }
  if (has('wall')) {
    if (id === 'standing-quad-stretch') box('wall', [60, 85, 0], [2, 170, 85])
    else box('wall', [0, 85, wallZ + 1], [100, 170, 2])
  }
  if (has('doorway')) {
    for (const x of [-54, 54]) box('doorway', [x, 94, 0], [8, 188, 10])
    box('doorway', [0, 191, 0], [116, 6, 10])
  }
  if (has('mat')) {
    const length =
      id === 'butterfly-stretch'
        ? 108
        : id === 'kneeling-hip-flexor-stretch' ||
            id === 'quad-setting' ||
            id === 'cat-cow-stretch' ||
            child
          ? 150
          : 222
    const z = id === 'quad-setting' ? 36 : id === 'butterfly-stretch' ? 23 : 0
    box('mat', [0, -1, z], [87, 2, length], 0xbadbd8)
  }
  if (id === 'levator') head = euler(0.57 * smooth((v - 0.32) / 0.68), 0.78 * smooth(v * 1.6))
  if (id === 'tilt') head = euler(0, 0, -0.56 * v)
  if (id === 'neck-flexion') head = lean(0.91 * v)
  if (id === 'chin-retraction') chinline = 4 - 8 * v
  if (id === 'reach') {
    torso = lean(0.14 * v)
    head = lean(0.22 * v)
    bow = -5 * v
  }
  if (id === 'side-reach') torso = euler(0, 0, -0.4 * smooth((v - 0.58) / 0.42))
  if (id === 'doorway-chest-stretch') {
    hip = [0, 92, -10 + 16 * v]
    torso = lean(0.09 * v)
  }
  if (id === 'wall-push-up') {
    const a = 0.06 + 0.29 * v
    hip = add([0, 7, 0], sagittal(a, 87))
    torso = lean(a)
  }
  if (calf) {
    const z = straight ? 25 + 19 * v : 19 + 10 * v
    hip = [0, 7 + sqrt(87 ** 2 - z * z) - (straight ? 0 : 3 + 11 * v), z - (straight ? 41 : 28)]
    torso = lean(0.31 + 0.08 * v)
  }
  if (id === 'supported-calf-raise') hip = [0, 94 + 11 * v, 14 - sqrt(205 - (3 + 11 * v) ** 2)]
  if (squat) {
    hip = [0, 93 - 38 * v, -30 * v]
    torso = lean(0.63 * v)
  }
  if (benchRow) {
    hip = [0, 90, -21]
    torso = lean(1.69)
  }
  if (id === 'prone-t-raise') {
    hip = [0, 64, -14]
    torso = lean(half)
  }
  if (id === 'kneeling-hip-flexor-stretch') {
    const z = 20 * v
    hip = [0, 7 + sqrt(44 ** 2 - z * z), z]
  }
  if (id === 'butterfly-stretch') {
    hip = [0, 11, 0]
    torso = lean(0.33)
  }
  if (id === 'quad-setting') {
    hip = [0, 11, 2.5 * (1 - v)]
    torso = lean(-0.19)
    rod('towelRoll', [-22, 4, 86], [2, 4, 86], 4, pad)
  }
  if (id === 'seated-knee-relax') {
    hip[2] = 3 * (1 - v)
    box('lowStool', [-10, 17, 85], [26, 34, 24])
  }
  if (['supine-hamstring', 'knee-to-chest', 'glute-bridge'].includes(id)) {
    const a = id === 'glute-bridge' ? 0.385 * v : 0
    torso = lean(-half - a)
    head = lean(a)
    hip = [0, 12 + 54 * sin(a), -54 + 54 * cos(a)]
  }
  if (sideLying) {
    hip = [0, 23, 0]
    torso = quat(euler(0, adduct ? -half : half, 0), euler(0, 0, adduct ? half : -half))
  }
  if (floor) {
    const a = child ? 1.19 * v : 0
    hip = [0, 7 + 44 * cos(a), -44 * sin(a)]
    torso = lean(half - (child ? 0.287 - 0.39 * v : Math.asin(16 / 54)))
    if (cat) {
      bow = 9 * v
      head = lean(-0.52 * v)
    }
  }
  if (id === 'knee-push-up') {
    const a = 0.64 - 0.46 * v
    hip = add([0, 7, -38], sagittal(half - a, 44))
    torso = lean(half - a)
  }
  if (id === 'plank') {
    const a = 0.35 - 0.193 * v
    torso = lean(half - a)
    hip = [0, 36 - 54 * sin(a), 43 - 54 * cos(a)]
  }
  const local = (p, x, y, z) => add(p, rotate(torso, [x, y, z]))
  const center = local(hip, 0, 54, 0)
  joint('Pelvis', hip, torso)
  joint('Chest', center, torso)
  joint('Spine', local(hip, 0, 28, bow), torso)
  const face = quat(torso, head)
  const neck = id === 'glute-bridge' ? add(center, [0, 0, -6]) : local(center, 0, 6, chinline)
  joint('Neck', neck, face)
  const skull = joint('Head', add(neck, rotate(face, [0, 12, 1])), face)
  if (id === 'neck-front-press' || id === 'neck-back-press')
    arrows(add(skull, [0, 20, id === 'neck-front-press' ? 9 : -9]), Z)
  // R is evaluated first, so contralateral grips can bind to solved world joints.
  const P = (k) => frame.joints[k].p
  for (const d of [-1, 1]) {
    const R = d < 0,
      k = R ? 'R' : 'L',
      x = 10 * d,
      w = 20 * d
    const h = joint(k + 'Hip', sideLying ? local(hip, x, 0, 0) : add(hip, [x, 0, 0])),
      a = joint(k + 'Shoulder', local(center, sideLying ? 16 * d : w, 0, 0))
    const leg = (target, pole = Z) => {
      const r = ik(h, 44, 43, target, pole)
      return [r.mid, r.end]
    }
    const arm = (target, pole = [d, -1, -0.5]) => {
      const r = ik(a, 31, 32, target, pole)
      return [r.mid, r.end]
    }
    const chain = (root, u, b, l1, l2) => {
      const mid = step(root, u, l1)
      return [mid, step(mid, b, l2)]
    }
    const kick = (u, b) => chain(h, sagittal(u), sagittal(b), 44, 43)
    const swing = (u, b) => chain(a, u, b, 31, 32)
    let legs = seated ? kick(half, PI) : leg([x, 7, 0]),
      foot = [0, -3, 14]
    let arms = seated ? arm([x, 60, 33], [d, -1, -1]) : arm([25 * d, 86, 7], [d, 0, -1])
    if (id === 'seated-heel-slide' && R) legs = leg([x, 7, 62 - 40 * v], [0, 1, 1])
    if (id === 'seated-knee-relax' && R) {
      legs = leg([x, 41, 86.5], Y)
      foot = [0, 12, 5]
    }
    if (id === 'seated-knee-extend' && R) {
      legs = kick(half, PI - 1.55 * v)
      foot = rotate(lean(-1.55 * v), [0, -3, 14])
    }
    if (id === 'quad-setting') {
      legs = leg([x, R ? 15 : 7, 86.9], Y)
      foot = [0, 14, 3]
      arms = arm([w, 5, -19], [d, 0, -1])
      if (R) arrows(add(legs[0], [0, 16, 0]), Y)
    }
    if (squat) {
      legs = leg([d * 16, 7, 0])
      arms = swing(Z, Z)
    }
    if (id === 'wall-push-up') {
      legs = leg([x, 7, 0])
      arms = arm([d * 25, 145, wallZ - 4], [d, -1, -1])
    }
    if (calf || id === 'supported-calf-raise') {
      legs = leg([x, calf ? 7 : 7 + 11 * v, calf ? (R ? (straight ? -41 : -28) : 8) : hip[2]])
      if (!calf) foot = [0, -3 - 11 * v, 14 - hip[2]]
      arms = arm([w, 137, wallZ - 4], [d, -1, 0])
    }
    if (id === 'standing-hamstring-curl') {
      arms = arm([w, 90, 24], [d, 0, -1])
      if (R) {
        legs = kick(PI, PI + 1.88 * v)
        foot = sagittal(half + 1.88 * v, 14)
      }
    }
    if (id === 'standing-quad-stretch') {
      if (R) {
        legs = kick(PI, PI + 2.77 * v)
        foot = sagittal(half + 2.77 * v, 14)
        arms = arm(legs[1], [-1, 0, -1])
      } else arms = arm([55, 120, 15])
    }
    if (id === 'doorway-chest-stretch') {
      legs = leg([x, 7 + (R ? 6 * sin(PI * v) : 0), R ? 24 * v : -10])
      // Constrain the forearm to the inner edge of each jamb.
      const z = 0,
        dx = sqrt(31 ** 2 - (a[2] - z) ** 2 - (a[1] - 146) ** 2)
      a[0] = d * (46 - dx)
      arms = swing([(d * dx) / 31, (146 - a[1]) / 31, (z - a[2]) / 31], Y)
    }
    if (id === 'kneeling-hip-flexor-stretch') {
      legs = R ? kick(PI + Math.asin((20 * v) / 44), -half) : leg([x, 7, 48])
      if (R) foot = [0, -2, -14]
      arms = arm([d * 15, hip[1] + 1, 10 + hip[2]])
    }
    if (id === 'butterfly-stretch') {
      legs = leg([d * 6, 8, 45], [d, 0.95 - 0.85 * v, 0])
      arms = arm(legs[1])
      foot = [0, 0, 14]
    }
    if (id === 'glute-bridge' || id === 'knee-to-chest' || id === 'supine-hamstring') {
      arms = arm([w, 5, 7], [-d, 1, 0])
      legs = leg([x, 7, 55], Y)
      if (id === 'knee-to-chest') {
        const f = R ? v : 0
        legs = kick(half - 2.33 * f, half + 0.28 * f)
        foot = [0, 14, 3]
      }
      if (id === 'supine-hamstring' && R) {
        legs = kick(-0.36, 1.56 - 1.85 * v)
        foot = [0, 4, -14]
      }
    }
    if (sideLying) {
      const upper = R !== adduct
      const direction = [adduct ? -1 : 1, 0, 0]
      if (id === 'clamshell') {
        legs = leg([8, upper ? 15.1 : 5.1, 65], add(direction, [0, upper ? 1.65 * v : -0.1, 0]))
      } else if (adduct && upper) legs = leg([-30, 7, 27], [-1, 1, 0])
      else {
        const theta = R ? v * (adduct ? 0.3 : 0.64) : 0
        // Rest the lower knee and ankle on the mat at their respective radii.
        const dir = (a) => [0, sin(a), cos(a)]
        const thigh = theta - (upper ? 0 : Math.asin((h[1] - 6.52) / 44))
        const shin = theta - (upper ? 0 : Math.asin((6.52 - 5.1) / 43))
        legs = chain(h, dir(thigh), dir(shin), 44, 43)
      }
      foot = mul(direction, 14)
      arms = upper ? arm([direction[0] * 27, 5, -38], [0, 0, -1]) : arm([0, 10, -71], direction)
    }
    if (benchRow) {
      legs = R ? leg([-30, 7, -35]) : kick(PI - Math.acos(41 / 44), -half)
      if (!R) foot = [0, -2, -14]
      arms = R ? arm([-27, 22 + 47 * v, 32 - 28 * v], [-0.12, 1, -1]) : arm([16, 46, 41], [1, 0, -1])
    }
    if (id === 'prone-t-raise') {
      legs = leg([x, 7, -14 - sqrt(87 ** 2 - 57 ** 2)])
      const b = 0.38 + 1.16 * v
      arms = swing([d * sin(b), -cos(b), 0], [d * sin(b - 0.12), -cos(b - 0.12), 0])
    }
    if (floor) {
      const active = smooth((Math.abs(v) - 0.17) / 0.83)
      const extendingLeg = id === 'bird-dog' && (R ? v > 0 : v < 0)
      const legAngle = extendingLeg ? active * half : child ? -1.19 * v : 0
      legs = kick(PI + legAngle, -half)
      foot = [0, -2, -14]
      const reach = id === 'bird-dog' && !extendingLeg ? smooth(Math.abs(v) * 1.24) : 0
      if (id === 'bird-dog') arms = swing(sagittal(PI - half * reach), sagittal(PI - half * reach))
      else arms = arm([w, 4, child ? 52 + 19 * v : 52], [d * 0.25, child ? 1 : 0, -1])
    }
    if (id === 'knee-push-up') {
      legs = kick(half - 0.64 + 0.46 * v + PI, -1.22)
      foot = [0, 0, -14]
      arms = arm([25 * d, 4, 46], [d * 0.65, 0, -1])
    }
    if (id === 'plank') {
      arms = swing([0, -1, 0], Z)
      legs = leg([x, 14, -92.8 - 3.5 * v], [0, -1, 0])
      foot = [0, -10, -7]
    }
    if (id === 'reach') arms = arm([d * 3, 148, 25 + 43 * v])
    if (id === 'biceps-stretch')
      arms = arm([d * 3, 148 - sqrt(63 ** 2 - 17 ** 2 - (16 + 28 * v) ** 2), -16 - 28 * v])
    if (id === 'bicep-curl')
      arms = swing([d * 0.15, -sqrt(1 - 0.15 ** 2), 0], sagittal(PI - 0.12 - 2.39 * v))
    if (overhead) {
      const angle = 2.45 * (1 - v) + 0.07
      const grip = [d * 3, 104 + 29 + 29 * cos(angle), -7 - 29 * sin(angle)]
      arms = arm(grip, [d * 0.65, 1, 1])
    }
    if (id === 'triceps-stretch') {
      if (R) arms = swing([sin(0.25 * v), cos(0.25 * v), 0], [0, -0.78, -sqrt(1 - 0.78 ** 2)])
      else arms = arm(P('RElbow'), [1, 1, -0.45])
    }
    if (id === 'cross') {
      const b = 0.18 + 0.86 * v
      arms = R
        ? swing([sin(b), 0, cos(b)], [sin(b), 0, cos(b)])
        : arm(mix(P('RShoulder'), P('RElbow'), 0.69), [1, -1, 1])
    }
    if (id === 'side-reach') {
      const b = 3.52 * smooth(v / 0.84),
        dir = rotate(torso, [d * sin(b), -cos(b), 0])
      arms = R ? swing(dir, dir) : arm(local(hip, 16, 10, 3))
    }
    if (id.startsWith('neck-') && id.endsWith('press') && R) {
      const front = id === 'neck-front-press'
      arms = arm(add(skull, [-3, 3, front ? 12 : -12]), [-1, 0.15, front ? 1 : -1])
    }
    if (id === 'band-pull-apart' || id === 'lateral-raise') {
      const b = (id === 'band-pull-apart' ? 1.24 : 1.43) * v + 0.06,
        dir = [d * sin(b), 0, cos(b)]
      arms =
        id === 'lateral-raise'
          ? swing([d * sin(b), -cos(b), 0], [d * sin(b - 0.09), -cos(b - 0.09), 0])
          : arm(step(a, dir, 62.5))
    }
    if (id === 'banded-row') arms = arm([d * 24, 146 - 21 * v, 62 - 52 * v], [d * 0.19, -1, -1])
    if (id === 'rotation' && R) {
      const b = 0.78 - 1.6 * v
      arms = swing([0, -1, 0], [sin(b), 0, cos(b)])
      line([59, 117, 24], arms[1])
      ball('anchor', [59, 117, 24], 3, slate)
    }
    if (id === 'face-pull') arms = arm([d * (12 + 14 * v), 159, 61 - 51 * v], [d, 0.17, -1])
    const [knee, ankle] = legs
    link(k + 'Hip', k + 'Knee', knee, 44)
    link(k + 'Knee', k + 'Ankle', ankle, 43)
    joint(k + 'Toe', add(ankle, foot))
    if (id === 'knee-to-chest' || id === 'supine-hamstring') {
      const grip =
        id === 'knee-to-chest' ? mix(P('RKnee'), P('RAnkle'), 0.19) : mix(P('RHip'), P('RKnee'), 0.7)
      const support = add(grip, [d * 7, 0, 0])
      // Approach the shin from a relaxed position before closing the grip.
      const catchPoint =
        id === 'knee-to-chest' ? mix([w, 5, 7], support, smooth((v - 0.19) / 0.67)) : support
      arms = arm(catchPoint, [d, 1, 0])
    }
    const [elbow, palm] = arms
    link(k + 'Shoulder', k + 'Elbow', elbow, 31)
    link(k + 'Elbow', k + 'Hand', palm, 32)
    if (has('dumbbells') && !overhead && (R || !benchRow))
      weight(k + 'Dumbbell', palm, benchRow || id === 'lateral-raise' ? Z : X)
    if (id === 'banded-row') line(palm, [0, 135, 96])
  }
  if (overhead) weight('dumbbell', mix(P('RHand'), P('LHand'), 0.5), X)
  if (id === 'band-pull-apart') line(P('RHand'), P('LHand'))
  if (id === 'banded-row') ball('anchor', [0, 135, 96], 3, slate)
  if (id === 'face-pull') {
    const anchor = [0, 166, 95],
      fork = [0, 160, 79 - 47 * v]
    box('cable', [0, 83, 95], [5, 166, 5], slate)
    ball('pulley', anchor, 5, steel)
    line(anchor, fork)
    line(fork, P('RHand'))
    line(fork, P('LHand'))
  }
}
module.exports = definitions.map(([id, yaw, pitch, regions, props, sequence]) => {
  const highlight = regions
    .split(' ')
    .flatMap((r) => (bilateral.has(id) ? ['R' + r, 'L' + r] : ['R' + r]))
    .map((k) => k[0] + k[1].toUpperCase() + k.slice(2))
    .join(' ')
  return spec(id, 'body', yaw, pitch, [0, 86, 0], 210, highlight, props, body, sequence)
})
