const assert = require('node:assert/strict')
const { readFileSync, readdirSync } = require('node:fs')
const { join } = require('node:path')
const { test } = require('node:test')
const { meta } = require('../src/geometry.json')
const descriptions = require('../src/descriptions.json')

const exerciseDir = join(__dirname, '..', 'src', 'exercises')
const exercises = readdirSync(exerciseDir)
  .filter((name) => name.endsWith('.json'))
  .flatMap((name) => JSON.parse(readFileSync(join(exerciseDir, name), 'utf8')))

test('all anatomical regions have documented mobility and strength exercises', () => {
  const types = ['stretch', 'strength']
  const regions = [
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
  ]
  const missing = new Set(regions.flatMap((region) => types.map((type) => region + '/' + type)))
  const ids = new Set()
  for (const move of exercises) {
    const { id, region, type, poses, steps, bilateral } = move
    assert.match(id, /^[a-z]+(?:-[a-z]+)*$/)
    assert.ok(!ids.has(id), 'Repeated exercise ID: ' + id)
    ids.add(id)
    assert.ok(types.includes(type) && regions.includes(region), id + ': unknown type or region')
    missing.delete(region + '/' + type)
    const summary = type === 'stretch' ? move.duration : move.equipment
    const fields = [move.name, move.view, move.source, move.tip, summary, ...steps, ...poses]
    assert.ok(
      fields.every((s) => typeof s === 'string' && s.trim()),
      id + ': missing description',
    )
    assert.equal(new URL(move.url).protocol, 'https:', id + ': exercise source')
    assert.equal(steps.length, 3, id + ': instruction count')
    if (bilateral !== undefined) assert.equal(typeof bilateral, 'boolean', id + ': invalid laterality')
    const cues = [...steps, ...poses].join(' ')
    assert.doesNotMatch(cues.replace(/\{[同对]\}/g, ''), /[{}]/, id + ': unknown side token')
    assert.equal(/\{[同对]\}/.test(cues), !bilateral, id + ': side cues must match unilateral poses')
  }
  assert.deepEqual([...missing], [], 'Missing regional exercises')
})

test('exercise muscles match the region and support side switching', () => {
  // One compressed mesh can represent a pair. Other pairs have a row per side.
  const sides = new Map()
  for (const [key, , side, , , mirrored] of meta) {
    if (!sides.has(key)) sides.set(key, new Set())
    sides.get(key).add(side)
    if (mirrored) sides.get(key).add(-side)
  }
  for (const { id, region, muscles, secondary = [] } of exercises) {
    assert.ok(
      Array.isArray(muscles) && muscles.length > 0 && Array.isArray(secondary),
      id + ': invalid targets',
    )
    const keys = [...muscles, ...secondary]
    assert.equal(new Set(keys).size, keys.length, id + ': repeated muscle or role')
    for (const key of keys) {
      const label = id + ' / ' + key
      assert.ok(
        descriptions[key] && [0, 1, 2].includes(descriptions[key][2]),
        label + ': not muscle tissue',
      )
      const pair = sides.get(key)
      assert.ok(pair?.has(1) && pair.has(-1), label + ': missing right or left muscle')
      if (muscles.includes(key)) {
        // The knee view includes the muscles crossing it from the thigh and calf.
        const allowed = region === '膝部' ? ['膝部', '大腿', '小腿'] : [region]
        assert.ok(allowed.includes(descriptions[key][1]), label + ': primary muscle outside ' + region)
      }
    }
  }
})

const specs = require('../src/animations')
const { evaluateExercise, mirrorPose, ik, mix, sub, rotate, Y, mul } = require('../src/animations/math')
const distance = (a, b) => Math.hypot(...sub(a, b))
const near = (a, b, label) => assert.ok(Math.abs(a - b) < 1e-6, label + ' ' + a + ' != ' + b)
const pose = (id, t = specs[id].previewT) => evaluateExercise(specs[id], t)
const samples = Array.from({ length: 41 }, (_, i) => i / 40)
test('exact catalog and rig distribution', () => {
  assert.deepEqual(Object.keys(specs).sort(), exercises.map((m) => m.id).sort())
  for (const [rig, n] of Object.entries({ body: 45, hand: 8, foot: 5 }))
    assert.equal(Object.values(specs).filter((s) => s.rig === rig).length, n)
  for (const [type, n] of Object.entries({ stretch: 27, strength: 31 }))
    assert.equal(exercises.filter((m) => m.type === type).length, n)
})
test('finite unit rotations and immutable bone lengths throughout every mirrored loop', () => {
  for (const { id, poses, bilateral } of exercises) {
    const s = specs[id]
    assert.equal(s.phaseTimes.length, poses.length, id)
    assert.ok(s.duration >= 3.8 && s.duration <= 5.2 && s.previewT > 0 && s.previewT < 1, id)
    assert.ok(s.highlight.length && Array.isArray(s.props) && s.camera.distance > 0 && s.camera.span > 0)
    assert.deepEqual(pose(id, 0).joints, pose(id, 1).joints, id)
    const bones = pose(id, 0).bones
    assert.ok(bones.length >= 8)
    for (const [i, t] of s.phaseTimes.entries()) assert.equal(pose(id, t).phase, i, id)
    for (const t of new Set([...samples, ...s.phaseTimes, ...s.timeline.keys.map(([time]) => time)])) {
      const original = pose(id, t)
      assert.deepEqual(original.bones, bones, id)
      for (const side of bilateral ? [1] : [1, -1]) {
        const frame = side === 1 ? original : evaluateExercise(s, t, side)
        if (side === -1) {
          assert.deepEqual(mirrorPose(frame), original, id)
          assert.deepEqual(frame, mirrorPose(original), id)
        }
        for (const [name, { p, q }] of Object.entries(frame.joints)) {
          assert.ok([...p, ...q].every(Number.isFinite), id + name)
          near(Math.hypot(...q), 1, id + name)
          if (s.rig !== 'hand') assert.ok(p[1] >= 0, id + name)
        }
        for (const { p, q, size } of frame.props) {
          assert.ok([...p, ...q, ...size].every(Number.isFinite), id)
          near(Math.hypot(...q), 1, id)
        }
        for (const [a, b, l] of frame.bones) {
          const root = frame.joints[a],
            end = frame.joints[b]
          near(distance(root.p, end.p), l, id + a)
          near(distance(mul(rotate(root.q, Y), l), sub(end.p, root.p)), 0, id + a)
        }
      }
    }
  }
})
test('two-bone solver handles unreachable, collinear and coincident targets', () => {
  for (const target of [
    [0, 100, 0],
    [0, 0, 0],
    [0, -1, 0],
    [1, 1, 1],
  ]) {
    const { mid, end } = ik([0, 0, 0], 3, 2, target, Y)
    near(Math.hypot(...mid), 3, 'upper')
    near(distance(end, mid), 2, 'lower')
    near(Math.hypot(...end), Math.max(1, Math.min(5, Math.hypot(...target))), 'reach')
  }
})
test('contacts, grips, head clearance and stationary supports', () => {
  for (const t of samples) {
    const points = (id) =>
      Object.fromEntries(Object.entries(pose(id, t).joints).map(([k, j]) => [k, j.p]))
    const row = points('one-arm-dumbbell-row')
    for (const p of [row.LHand, row.LKnee]) assert.ok(p[0] > -1 && p[0] < 29 && Math.abs(p[2] - 2) < 44)
    near(row.LKnee[1], 49, 'bench knee')
    near(row.LHand[1], 46, 'bench hand')
    near(row.RAnkle[1], 7, 'stance')
    assert.ok(row.RHand[0] + 6 < -1)
    const ext = pose('dumbbell-overhead-tricep-extension', t)
    assert.equal(ext.props.filter((p) => p.name === 'dumbbell').length, 1)
    for (const p of ext.props.filter((p) => p.name.startsWith('dumbbell')))
      assert.ok(distance(p.p, ext.joints.Head.p) > 18)
    for (const id of ['reach', 'biceps-stretch', 'dumbbell-overhead-tricep-extension']) {
      const p = points(id)
      near(distance(p.RHand, p.LHand), 6, id)
    }
    const cross = points('cross')
    near(distance(cross.LHand, mix(cross.RShoulder, cross.RElbow, 0.69)), 0, 'upper arm')
    const triceps = points('triceps-stretch')
    near(distance(triceps.RElbow, triceps.LHand), 0, 'assisted elbow')
    for (const id of ['straight-calf-wall', 'bent-calf-wall']) {
      const p = points(id)
      for (const k of ['R', 'L']) {
        near(p[k + 'Ankle'][1], 7, id)
        near(p[k + 'Hand'][2], 61, id)
      }
      if (id === 'straight-calf-wall') near(distance(p.RHip, p.RAnkle), 87, id)
      else assert.ok(distance(p.RHip, p.RAnkle) < 86)
    }
    for (const [id, names] of Object.entries({
      'glute-bridge': ['Head', 'Chest', 'RAnkle', 'LAnkle'],
      clamshell: ['Pelvis', 'RAnkle', 'LAnkle'],
      'quad-setting': ['RAnkle'],
      'doorway-chest-stretch': ['RHand', 'LHand', 'RElbow', 'LElbow'],
      'wall-push-up': ['RHand', 'LHand'],
      'knee-push-up': ['RKnee', 'LKnee', 'RHand', 'LHand'],
      'neck-front-press': ['Head', 'RHand'],
      'neck-back-press': ['Head', 'RHand'],
      'band-ankle-flex': ['RHeel'],
      'foot-towel-curl': ['RHeel'],
      'supported-calf-raise': ['RToe', 'LToe'],
    })) {
      const p = points(id)
      for (const k of names) near(distance(p[k], pose(id, 0).joints[k].p), 0, id + k)
    }
  }
  const quad = pose('standing-quad-stretch').joints
  near(distance(quad.RHand.p, quad.RAnkle.p), 0, 'ankle grip')
})
test('bird dog returns to quadruped between contralateral extensions', () => {
  const bird = (t) => pose('bird-dog', t)
  assert.deepEqual(
    [0, 0.22, 0.48, 0.72, 1].map((t) => bird(t).phase),
    [0, 1, 0, 2, 0],
  )
  assert.deepEqual(bird(0).joints, bird(0.48).joints)
  for (const [time, arm, leg] of [
    [0.22, 'L', 'R'],
    [0.72, 'R', 'L'],
  ]) {
    const p = bird(time).joints
    assert.ok(p[arm + 'Hand'].p[2] > 100 && p[leg + 'Ankle'].p[2] < -80)
    near(p[leg + 'Hand'].p[1], 4, 'hand')
    near(p[arm + 'Knee'].p[1], 7, 'knee')
  }
  assert.ok(bird(0.04).joints.LHand.p[2] > bird(0).joints.LHand.p[2])
  near(bird(0.04).joints.RKnee.p[1], 7, 'leg delay')
})
test('side lying axes, anchored feet and assisted stretches', () => {
  for (const t of samples) {
    for (const id of ['clamshell', 'side-lying-hip-abduction', 'side-lying-adduction']) {
      const { joints: j } = pose(id, t)
      assert.ok(j.Head.p[2] < 0 && j.RAnkle.p[2] > 0, id)
      if (id !== 'side-lying-adduction' || t === 0) {
        const side = id === 'side-lying-adduction' ? 'R' : 'L'
        near(j[side + 'Ankle'].p[1], 5.1, id + ' ankle on mat')
        assert.ok(Math.abs(j[side + 'Knee'].p[1] - 6.52) < 0.1, id + ' knee on mat')
      }
      if (id === 'clamshell') near(distance(j.RAnkle.p, j.LAnkle.p), 10, id)
      if (id === 'side-lying-adduction') near(j.LAnkle.p[1], 7, id)
    }
    const roll = pose('arch-ball-roll', t)
    const ball = roll.props.find((p) => p.name === 'ball')
    const arch = roll.props.find((p) => p.name === 'RArch' && p.color !== 'active')
    near(ball.p[1], ball.size[1], 'ground')
    const dz = (ball.p[2] - arch.p[2]) / arch.size[2]
    near(arch.p[1] - arch.size[1] * Math.sqrt(1 - dz * dz), 2 * ball.size[1], 'arch')
    const rotation = pose('rotation', t).joints
    near(rotation.RHand.p[1], rotation.RElbow.p[1], 'external rotation')
    const hand = pose('thumb-slide', t).joints
    near(hand.RDigit4IP.p[1], hand.RDigit4Base.p[1], 'thumb stays level')
  }
  for (const id of ['knee-to-chest', 'supine-hamstring']) {
    const j = pose(id).joints
    const grip =
      id === 'knee-to-chest' ? mix(j.RKnee.p, j.RAnkle.p, 0.19) : mix(j.RHip.p, j.RKnee.p, 0.7)
    near(distance(mix(j.RHand.p, j.LHand.p, 0.5), grip), 0, id)
  }
})
test('resistance bands and cable stay clear of the torso and face', () => {
  for (const t of samples) {
    const band = pose('band-pull-apart', t)
    assert.ok(band.joints.RHand.p[2] > 15 && band.joints.LHand.p[2] > 15)
    const pull = pose('face-pull', t)
    const rope = pull.props.filter((o) => o.name === 'band')
    assert.equal(rope.length, 3)
    for (const strand of rope) {
      for (const f of [-0.5, -0.25, 0, 0.25, 0.5]) {
        const point = strand.p.map((x, i) => x + rotate(strand.q, Y)[i] * strand.size[1] * f)
        assert.ok(distance(pull.joints.Head.p, point) > 14)
      }
    }
  }
})
