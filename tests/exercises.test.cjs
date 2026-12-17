const assert = require('node:assert/strict')
const { readFileSync, readdirSync } = require('node:fs')
const { join } = require('node:path')
const { test } = require('node:test')
const { meta } = require('../src/geometry.json')
const descriptions = require('../src/descriptions.json')

const exerciseDir = join(__dirname, '..', 'src', 'exercises')
const svgDir = join(__dirname, '..', 'src', 'illustrations')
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
    const inset = move.insetY ?? 0
    const height = move.frames ? 512 : 162
    assert.ok(Number.isInteger(inset) && inset >= 0 && inset * 2 < height, id + ': invalid image inset')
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

test('offline exercise illustrations share unique IDs and resolve all local references', () => {
  const ids = new Set(),
    refs = []
  function add(id) {
    assert.ok(!ids.has(id), 'Duplicate SVG ID: ' + id)
    ids.add(id)
  }
  for (const file of readdirSync(svgDir).filter((name) => name.endsWith('.svg'))) {
    const svg = readFileSync(join(svgDir, file), 'utf8').replace(/<!--[\s\S]*?-->/g, '')
    for (const [, id] of svg.matchAll(/\sid=["']([^"']+)["']/g)) add(id)
    for (const [, ref] of svg.matchAll(/(?:\bhref=["']|url\(["']?)([^"')]+)["')]/g))
      refs.push([file, ref])
  }
  for (const { id, frames, poses } of exercises) {
    if (frames) {
      assert.ok(
        [2, 3].includes(frames.length) && frames.length === poses.length,
        id + ': frame captions',
      )
      for (const frame of frames) {
        assert.ok([1, 2, 3].includes(frame), id + ': invalid frame number')
        const file = join(svgDir, 'workout-guide', id, 'frame-' + frame + '.svg')
        assert.ok(/<path\b[^>]*\sd="[mM][^"]+"/.test(readFileSync(file, 'utf8')), file)
        add('pose-' + id + '-' + frame)
      }
    } else {
      assert.ok([2, 3].includes(poses.length), id + ': expected two or three original drawings')
      const sequence = poses.length === 3 ? ['start', 'middle', 'end'] : ['start', 'end']
      for (const pose of sequence) refs.push([id, '#pose-' + id + '-' + pose])
    }
  }
  for (const [file, ref] of refs) {
    assert.ok(ref.startsWith('#') && ids.has(ref.slice(1)), file + ': unresolved SVG reference ' + ref)
  }
})
