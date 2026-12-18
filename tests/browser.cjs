// Exercise the published subpath and the standalone file without external requests.
const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { join } = require('node:path')
const { pathToFileURL } = require('node:url')
const directory = join(__dirname, '..', 'src', 'exercises')
const moves = require('node:fs')
  .readdirSync(directory)
  .filter((name) => name.endsWith('.json'))
  .flatMap((name) => require(join(directory, name)))
const inRegion = (region, type) => moves.filter((row) => row.region === region && row.type === type)
const stretches = inRegion('肩背', 'stretch')
const strength = inRegion('肩背', 'strength')
const descriptions = require('../src/descriptions.json')

const { preview, prefix } = require('../src/preview.cjs')
const { chunks } = require('../assets/manifest.json')
const { once } = require('node:events')
const { readFileSync } = require('node:fs')
const { gzipSync, gunzipSync } = require('node:zlib')
const { execFileSync } = require('node:child_process')

function measure() {
  const proto = WebGL2RenderingContext.prototype
  const draw = proto.drawElements,
    read = proto.readPixels
  const stats = (window.atlasStats = { calls: 0, reads: 0, frames: [] })
  proto.drawElements = function (...args) {
    if (this.canvas.parentElement?.id === 'field') {
      if (!stats.calls) {
        stats.firstDraw = performance.now()
        queueMicrotask(() => (stats.firstFrameCalls = stats.calls))
        requestAnimationFrame(() => (stats.firstFrame = performance.now()))
      }
      stats.calls++
    }
    return draw.apply(this, args)
  }
  proto.readPixels = function (...args) {
    if (this.canvas.parentElement?.id === 'field') {
      stats.reads++
      stats.size = args.slice(2, 4)
    }
    return read.apply(this, args)
  }
  new MutationObserver(() => {
    if (!document.querySelector('#labels .tag')) return
    if (stats.frames.at(-1)?.calls !== stats.calls)
      stats.frames.push({ ms: Math.round(performance.now()), calls: stats.calls })
  }).observe(document, { childList: true, subtree: true })
}

async function testViewer(browser, url) {
  const errors = [],
    unexpected = []
  const allowed = new Map(Object.entries(chunks).map(([name, c]) => [url + c.file, name]))
  async function open(options = {}, intercept) {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 820 },
      serviceWorkers: 'block',
      ...options,
    })
    page.setDefaultTimeout(25000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (
        m.type() === 'error' &&
        !(intercept && m.text().includes('404') && m.location().url === url + chunks.extra.file)
      )
        errors.push(m.text())
    })
    const requests = []
    page.on('request', (request) => {
      const path = request.url()
      if (/^https?:/.test(path) && (options.offline || (!allowed.has(path) && path !== url)))
        unexpected.push(path)
    })
    await page.route(/^https?:/, async (route) => {
      const path = route.request().url()
      const name = allowed.get(path)
      if (options.offline || (!name && path !== url)) {
        return route.abort()
      }
      if (name) {
        requests.push(name)
        if (intercept && (await intercept(route, name, requests))) return
      }
      return route.continue()
    })
    await page.addInitScript(measure)
    return { page, requests }
  }
  const { page, requests } = await open()
  await page.addInitScript(() => {
    const contexts = new Set()
    const original = HTMLCanvasElement.prototype.getContext
    window.webglStats = { count: 0, lost: 0 }
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      const ctx = original.call(this, type, ...args)
      if (ctx && type.includes('webgl') && !contexts.has(ctx)) {
        contexts.add(ctx)
        webglStats.count++
        this.addEventListener('webglcontextlost', () => webglStats.lost++)
      }
      return ctx
    }
  })
  const text = (id) => page.locator('#' + id).textContent()
  const pick = (section, name) =>
    page
      .locator('#' + section)
      .getByText(name, { exact: true })
      .click()

  await page.goto(url + '#foot')
  await page.locator('#status').waitFor({ state: 'hidden' })
  await page.locator('#labels .tag.on').waitFor()
  assert.equal(await text('title'), '距腓前韧带')
  // The viewer only places a label after reading the visible pixels of a mesh.
  // Click an unselected mesh at the point where its callout touches the model.
  const point = await page.evaluate(() => {
    const tags = Array.from(document.querySelectorAll('.tag'))
    const i = tags.findIndex((t) => !t.classList.contains('on'))
    if (i < 0) return null
    const rect = document.querySelectorAll('#leaders circle')[i].getBoundingClientRect()
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, name: tags[i].textContent }
  })
  assert.ok(point, 'Expected a second visible structure')
  await page.mouse.click(point.x, point.y)
  assert.ok((await text('title')).startsWith(point.name))
  await pick('views', '足底深层')
  await page.locator('#labels .tag.on').waitFor()
  assert.match(await text('title'), /足底短韧带/)
  assert.equal(
    await page
      .locator('.row:not(.off) .pick')
      .filter({ hasText: /足底长韧带|跖浅横韧带/ })
      .count(),
    0,
  )
  await page.locator('#query').fill('左ATFL')
  await page.locator('.pick').first().click()
  assert.match(await text('cat'), /左侧/)
  assert.equal(await text('title'), '距腓前韧带')
  await page.locator('#solo').click()
  assert.equal(await page.locator('.row:not(.off)').count(), 1)
  await page.locator('#solo').click()
  await pick('regions', '膝部')
  assert.equal(await text('title'), '髌外侧支持带')
  await pick('layers', '关节内')
  await page.locator('#labels .tag.on').waitFor()
  assert.equal(await text('title'), '外侧半月板')

  await page.setViewportSize({ width: 375, height: 812 })
  for (const area of ['膝部', '手部', '足部', '肩背']) {
    await pick('regions', area)
    const clear = await page.evaluate(() => {
      const rect = (id) => document.getElementById(id).getBoundingClientRect()
      return rect('layers').right <= rect('switches').left && rect('views').right <= rect('tools').left
    })
    assert.ok(clear, 'Overlapping mobile controls in ' + area)
  }
  await page.goto(url + '#compare')
  await page.locator('#labels .tag.on').waitFor()
  const openStretch = page.locator('#stretch-open')
  const stretchPanel = page.locator('#stretch-panel[open]')
  const largeFigure = page.locator('#stretch-large[open]')
  const state = () => page.evaluate(() => window.exercisePlayer.getState())
  const canvas = page.locator('#stretch-figure canvas')
  async function pixels() {
    const png = await canvas.screenshot()
    const foreground = await page.evaluate(async (data) => {
      const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob())
      const c = document.createElement('canvas')
      c.width = image.width
      c.height = image.height
      const ctx = c.getContext('2d')
      ctx.drawImage(image, 0, 0)
      const rgba = ctx.getImageData(0, 0, c.width, c.height).data
      let dark = 0
      for (let i = 0; i < rgba.length; i += 4) if (rgba[i] < 178) dark++
      return dark / (c.width * c.height)
    }, png.toString('base64'))
    assert.ok(foreground > 0.003 && foreground < 0.94, 'Expected mannequin pixels, got ' + foreground)
    return png
  }
  const sameCanvas = async (parent) => {
    await page.locator('#' + parent + ' #exercise-player canvas').waitFor()
    assert.ok(await canvas.evaluate((c) => c === window.originalPlayerCanvas))
    await pixels()
  }
  const checkPreviews = async () => {
    const entries = library.locator('[data-exercise]')
    const count = await entries.count()
    assert.ok(count > 0, 'Expected a non-empty catalog')
    await page.waitForFunction(() =>
      [...document.querySelectorAll('#exercise-list [data-exercise]')].every(
        (item) => item.querySelector('canvas')?.dataset.preview,
      ),
    )
    const valid = await entries.evaluateAll(
      (items) =>
        items.length > 0 &&
        items.every((item) => {
          const c = item.querySelector('canvas')
          if (!c || item.querySelectorAll('canvas').length !== 1 || !c.width || !c.height) return false
          const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
          return (
            c.dataset.preview.startsWith(item.dataset.exercise + ':') &&
            data.some((n, i) => i % 4 === 3 && n > 128)
          )
        }),
    )
    assert.ok(valid)
  }
  const checkExercise = async (id, selected) => {
    const move = moves.find((row) => row.id === id)
    const training = move.type === 'strength'
    const group = inRegion(move.region, move.type)
    const name = selected || descriptions[move.muscles[0]][0]
    await stretchPanel.locator('#stretch-move').filter({ hasText: move.name }).waitFor()
    assert.equal(await text('stretch-move'), move.name)
    assert.equal(await text('stretch-name'), name)
    assert.equal(await text('exercise-area'), move.region)
    assert.equal(await text('title'), name)
    assert.equal(await text('stretch-count'), `${group.indexOf(move) + 1} / ${group.length}`)
    assert.equal(
      await page.locator('.exercise-tabs [aria-pressed="true"]').getAttribute('id'),
      training ? 'type-strength' : 'type-stretch',
    )
    assert.equal(await text('stretch-duration'), move.equipment || move.duration)
    assert.ok(await stretchPanel.evaluate((el) => el.scrollWidth <= el.clientWidth))
    assert.doesNotMatch(await text('stretch-steps'), /[{}]/)
    assert.match(await page.locator('#stretch-source').getAttribute('href'), /^https:\/\//)
    await page.waitForFunction((id) => {
      const p = exercisePlayer.getState()
      return p.moveId === id && p.visible && p.frames > 0
    }, id)
    assert.equal(await page.locator('#anim-phases button').count(), move.poses.length)
    await canvas.waitFor()
  }
  await page.locator('#title').filter({ hasText: '大菱形肌' }).waitFor()
  await openStretch.click()
  await checkExercise('reach', '大菱形肌')
  await canvas.evaluate((c) => {
    window.originalPlayerCanvas = c
  })
  const first = await pixels(),
    start = await state()
  assert.ok(start.playing)
  await page.waitForFunction((t) => Math.abs(exercisePlayer.getState().t - t) > 0.21, start.t)
  assert.notDeepEqual(await pixels(), first)
  await page.locator('#anim-play').click()
  const paused = await state()
  assert.ok(!paused.playing && !paused.running)
  assert.deepEqual(await pixels(), await pixels())
  assert.equal((await state()).t, paused.t)
  await page.locator('#anim-phases button').last().click()
  assert.equal((await state()).phase, 1)
  const slider = page.locator('#anim-scrub')
  const bar = await slider.boundingBox()
  await page.mouse.move(bar.x + bar.width * 0.52, bar.y + bar.height / 2)
  await page.mouse.down()
  await page.mouse.move(bar.x + bar.width * 0.8, bar.y + bar.height / 2, { steps: 4 })
  await page.mouse.up()
  assert.ok((await state()).t > 0.72)
  const scale = await text('zoomval')
  await slider.press('-')
  await slider.press('ArrowLeft')
  await page.locator('#anim-speed').click()
  await page.keyboard.press('+')
  assert.equal(await text('zoomval'), scale)
  assert.equal((await state()).speed, 1.5)
  const box = await canvas.boundingBox(),
    x = box.x + 80,
    y = box.y + 85
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 65, y + 16, { steps: 3 })
  await page.mouse.up()
  assert.notEqual((await state()).yaw, paused.yaw)
  await page.mouse.wheel(0, -150)
  await page.waitForFunction(() => exercisePlayer.getState().zoom > 1)
  await page.locator('#anim-reset').click()
  assert.equal((await state()).yaw, paused.yaw)
  assert.equal((await state()).zoom, 1)
  assert.ok(await page.locator('#stretch-both').isVisible())
  assert.ok(await page.locator('#stretch-sides').isHidden())
  await page.locator('#stretch-close').click()
  await stretchPanel.waitFor({ state: 'hidden' })

  await page.locator('#exercise-library').click()
  const library = page.locator('#exercise-list')
  const toggleModel = page.locator('#exercise-model')
  await library.waitFor()
  assert.equal(await library.locator('[data-exercise]').count(), 6)
  await library.locator('[data-exercise="levator"]').click()
  await checkExercise('levator', '肩胛提肌')
  // No linked strength exercise for this muscle. Offer the library without changing the selection.
  await page.locator('#type-strength').click()
  await library.waitFor()
  assert.equal(await library.locator('[data-exercise]').count(), 7)
  assert.equal(await text('title'), '肩胛提肌')
  assert.match(await text('exercise-list'), /肩胛提肌暂无对应的力量训练/)
  assert.ok(await toggleModel.isHidden())
  await library.locator('[data-exercise="rotation"]').click()
  await checkExercise('rotation', '冈下肌')
  await toggleModel.click()
  assert.ok(await stretchPanel.evaluate((el) => !el.matches(':modal')))
  await toggleModel.click()
  assert.ok(await stretchPanel.evaluate((el) => el.matches(':modal')))
  await page.locator('#stretch-close').click()

  await page.goto(url + '#stretch')
  await checkExercise('levator', '肩胛提肌')
  assert.match(await text('cat'), /右侧/)
  assert.match(await text('stretch-steps'), /左侧胸前/)
  await page.locator('#anim-phases button').last().click()
  const rightView = await state()
  assert.equal((await state()).side, 1)
  await page.locator('#stretch-left').click()
  assert.equal(await page.locator('#stretch-left').getAttribute('aria-pressed'), 'true')
  assert.match(await text('cat'), /左侧/)
  assert.match(await text('stretch-steps'), /右侧胸前/)
  assert.equal((await state()).side, -1)
  assert.equal((await state()).yaw, -rightView.yaw)
  assert.equal((await state()).t, rightView.t)
  assert.equal((await state()).speed, 1.5)
  assert.equal((await state()).playing, false)
  await page.locator('#stretch-zoom').click()
  await sameCanvas('stretch-expanded')
  await slider.press('Escape')
  assert.equal((await state()).t, rightView.t)
  assert.equal(await page.evaluate(() => document.activeElement.id), 'stretch-zoom')
  await sameCanvas('stretch-stage-wrap')
  await largeFigure.waitFor({ state: 'hidden' })
  assert.ok(await stretchPanel.isVisible())
  await page.keyboard.press('Escape')
  await stretchPanel.waitFor({ state: 'hidden' })
  await openStretch.click()
  await checkExercise('levator', '肩胛提肌')

  await page.setViewportSize({ width: 1280, height: 820 })
  await checkExercise('levator', '肩胛提肌')
  for (const { id } of [...stretches.slice(1), stretches[0]]) {
    await page.locator('#stretch-next').click()
    await checkExercise(id)
  }
  await page.locator('#stretch-close').click()
  for (const muscle of ['小菱形肌', '斜方肌中束']) {
    await page.locator('#query').fill(muscle)
    await page.locator('.pick').first().click()
    await openStretch.click()
    await checkExercise('reach', muscle)
    assert.equal(await text('stretch-move'), '双手前伸')
    await page.locator('#stretch-close').click()
  }
  await openStretch.click()
  await page.locator('#type-strength').click()
  await checkExercise('band-pull-apart', '斜方肌中束')
  await page.locator('#exercise-contents').click()
  assert.match(await text('exercise-list'), /与斜方肌中束相关/)
  await page.locator('#exercise-contents').click()
  await page.goto(url + '#strength')
  for (const [index, { id }] of strength.entries()) {
    if (index) await page.locator('#stretch-next').click()
    await checkExercise(id)
    if (id === 'prone-t-raise') {
      await sameCanvas('stretch-stage-wrap')
      await page.locator('#stretch-zoom').click()
      await sameCanvas('stretch-expanded')
      await page.locator('#stretch-shrink').click()
    }
  }
  await page.goto(url + '#strength/face-pull')
  await checkExercise('face-pull', '三角肌肩胛冈部')
  await page.locator('#anim-phases button').last().click()
  const pull = await state()
  await pick('exercise-targets', '冈下肌')
  assert.equal((await state()).t, pull.t)
  assert.equal((await state()).speed, pull.speed)
  await pixels()
  await checkExercise('face-pull', '冈下肌')
  assert.equal(await page.locator('#exercise-targets [aria-pressed="true"]').textContent(), '冈下肌')

  await page.goto(url + '#strength/one-arm-dumbbell-row')
  await checkExercise('one-arm-dumbbell-row', '背阔肌')
  assert.equal((await state()).side, 1)
  await page.locator('#stretch-left').click()
  assert.match(await text('cat'), /左侧/)
  assert.match(await text('stretch-steps'), /左肘/)
  assert.equal((await state()).side, -1)
  await page.locator('#stretch-zoom').click()
  await largeFigure.waitFor()
  assert.match(await text('stretch-large-title'), /左侧背阔肌.*单臂哑铃划船/)
  await sameCanvas('stretch-expanded')
  await page.locator('#stretch-shrink').click()
  assert.ok(await stretchPanel.isVisible())
  await sameCanvas('stretch-stage-wrap')
  await page.locator('#stretch-zoom').click()
  await page.mouse.click(3, 3)
  await sameCanvas('stretch-stage-wrap')
  await page.locator('#stretch-zoom').click()
  await page.setViewportSize({ width: 390, height: 844 })
  await largeFigure.waitFor({ state: 'hidden' })
  await sameCanvas('stretch-stage-wrap')
  await page.setViewportSize({ width: 1280, height: 820 })
  await page.locator('#stretch-zoom').click()
  await page.goto(url + '#exercises')
  await library.waitFor()
  assert.ok(!(await largeFigure.count()))
  await page.goto(url + '#foot')
  await stretchPanel.waitFor({ state: 'hidden' })
  await openStretch.waitFor({ state: 'hidden' })
  assert.equal(await text('title'), '距腓前韧带')
  await page.locator('#exercise-library').click()
  await library.waitFor()
  assert.equal(await page.locator('#exercise-regions .on').textContent(), '足部')
  await page.locator('#type-strength').click()
  await library.locator('[data-exercise="foot-towel-curl"]').click()
  await checkExercise('foot-towel-curl')
  await pixels()
  await page.locator('#exercise-contents').click()
  const catalogSearch = page.locator('#exercise-search')
  await pick('exercise-regions', '全身')
  for (const q of ['肩', 'a', 'xxxx', '膝', '']) await catalogSearch.fill(q)
  await catalogSearch.fill('臀桥')
  assert.equal(await library.locator('[data-exercise]').count(), 1)
  await library.locator('[data-exercise="glute-bridge"]').click()
  await checkExercise('glute-bridge')
  await page.goto(url + '#exercises')
  await library.waitFor()
  for (const region of new Set(moves.map((row) => row.region))) {
    await pick('exercise-regions', region)
    for (const type of ['strength', 'stretch']) {
      await page.locator('#type-' + type).click()
      await checkPreviews()
      const items = await library
        .locator('[data-exercise]')
        .evaluateAll((nodes) => nodes.map((n) => n.dataset.exercise))
      assert.deepEqual(
        items.sort(),
        inRegion(region, type)
          .map((row) => row.id)
          .sort(),
      )
    }
  }
  await pick('exercise-regions', '膝部')
  await page.locator('#type-strength').click()
  await library.locator('[data-exercise="seated-knee-extend"]').click()
  await checkExercise('seated-knee-extend')
  await page.locator('#labels .tag.on').filter({ hasText: '股外侧肌' }).waitFor()
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto(url + '#strength/bird-dog')
  await checkExercise('bird-dog')
  assert.equal((await state()).t, 0)
  await sameCanvas('stretch-stage-wrap')
  await page.locator('#stretch-zoom').click()
  await sameCanvas('stretch-expanded')
  await page.locator('#anim-phases button').last().click()
  assert.equal((await state()).phase, 2)
  await page.locator('#stretch-shrink').click()
  await page.goto(url + '#stretch/bent-calf-wall')
  await checkExercise('bent-calf-wall')
  await page.locator('#stretch-left').click()
  assert.equal((await state()).side, -1)
  await toggleModel.click()
  assert.equal(await toggleModel.textContent(), '看动画')
  assert.equal((await state()).visible, false)
  await page.locator('#labels .tag.on').filter({ hasText: '比目鱼肌' }).waitFor()
  assert.match(await text('cat'), /左侧/)
  await toggleModel.click()
  await page.goto(url + '#strength/thumb-putty')
  await checkExercise('thumb-putty')
  await pixels()
  for (const id of ['supported-wrist-flexion', 'toe-arch-stretch', 'toe-fan', 'neck-front-press']) {
    const move = moves.find((m) => m.id === id)
    await page.goto(url + '#' + move.type + '/' + id)
    await checkExercise(id)
    const before = await pixels()
    await page.locator('#anim-phases button').last().click()
    assert.notDeepEqual(before, await pixels(), id)
  }
  await page.locator('#anim-play').click()
  await page.waitForFunction(() => exercisePlayer.getState().running)
  await page.waitForFunction(() => exercisePlayer.getState().t < 0.12)
  const relaxed = await pixels()
  await page.waitForFunction(() => {
    const { t } = exercisePlayer.getState()
    return t > 0.44 && t < 0.6
  })
  assert.notDeepEqual(relaxed, await pixels(), 'isometric effort pulses')
  await page.setViewportSize({ width: 1280, height: 820 })
  await page.goto(url + '#compare')
  await page.locator('#title').filter({ hasText: '大菱形肌' }).waitFor()
  await page.locator('#labels .tag.on').waitFor()
  assert.match(await text('title'), /菱形肌|肩胛提肌/)
  await page.locator('#about').click()
  await page.locator('#help[open]').waitFor()
  assert.match(await text('help'), /MIT License/)
  const stats = await page.evaluate(() => webglStats)
  console.log('WebGL contexts', stats)
  assert.deepEqual(stats, { count: 2, lost: 0 })
  assert.deepEqual(requests.sort(), ['extra', 'inner', 'shell'])
  await page.close()
  console.log('Atlas interaction and 58 exercise animations passed.')
  await testLoading(open, url)
  assert.deepEqual(errors, [])
  assert.deepEqual(unexpected, [])
}
async function testLoading(open, url) {
  const index = join(__dirname, '..', 'index.html')
  const html = readFileSync(index)
  const gzip = gzipSync(html, { level: 9 })
  assert.ok(html.length < 950000 && gzip.length < 260000)
  console.table({
    index: { raw: html.length, gzip: gzip.length },
    ...Object.fromEntries(
      Object.entries(chunks).map(([name, c]) => [name, { raw: c.rawBytes, gzip: c.compressedBytes }]),
    ),
  })
  const loaded = async (page) => {
    await page.locator('#status').waitFor({ state: 'hidden' })
    await page.locator('#labels .tag').first().waitFor()
  }
  for (const [hash, expected] of Object.entries({
    '': ['shell', 'inner'],
    bones: ['shell'],
    compare: ['inner', 'shell'],
    foot: ['extra', 'shell'],
    knee: ['extra', 'shell'],
    hand: ['extra', 'shell'],
    exercises: [],
    stretch: ['inner', 'shell'],
    'strength/face-pull': ['inner', 'shell'],
  })) {
    const { page, requests } = await open(
      hash === 'hand' ? { viewport: { width: 375, height: 812 }, deviceScaleFactor: 3 } : {},
    )
    await page.goto(url + (hash ? '#' + hash : ''))
    if (hash === 'exercises') {
      await page.locator('#exercise-list canvas[data-preview]').first().waitFor()
      assert.equal(await page.evaluate(() => atlasStats.calls), 0)
    } else {
      if (!hash) await page.waitForFunction(() => atlasStats.frames.some((f) => f.calls > 1400))
      await loaded(page)
      if (hash === 'hand') {
        assert.ok(
          await page
            .locator('#field canvas')
            .evaluate((c) => c.width === Math.floor(c.clientWidth * 1.5)),
        )
      }
      if (hash === 'stretch' || hash.startsWith('strength/'))
        await page.waitForFunction(() => exercisePlayer.getState().frames > 0)
      if (!hash) {
        const stats = await page.evaluate(() => atlasStats)
        console.log('Home timing (ms)', JSON.stringify(stats))
        assert.deepEqual(stats.size, [467, 315])
        assert.ok(stats.firstFrameCalls > 0 && stats.firstFrameCalls < 500)
        assert.ok(stats.frames[0].calls < 1110, 'Excessive draw calls before first labels')
        assert.deepEqual(requests, ['shell', 'inner'])
        await testPicking(page)
      }
    }
    console.log('Cold start', hash || '/', requests)
    assert.deepEqual(requests.sort(), expected.sort())
    await page.close()
  }

  // Hold every request until the user has changed views several times.
  const gates = {}
  for (const name of Object.keys(chunks)) gates[name] = Promise.withResolvers()
  const delayed = await open({}, async (route, name) => {
    await gates[name].promise
    if (name === 'extra') {
      const raw = gunzipSync(readFileSync(join(__dirname, '..', chunks.extra.file)))
      await route.fulfill({ body: raw, contentType: 'application/octet-stream' })
      return true
    }
  })
  const page = delayed.page
  await page.goto(url)
  await page.locator('#exercise-library').click()
  await page.locator('#exercise-list [data-exercise="levator"]').click()
  await page.waitForFunction(() => exercisePlayer.getState().frames > 1)
  await page.locator('#stretch-close').click()
  for (const query of ['胸最长肌', '左ATFL']) {
    await page.locator('#query').fill(query)
    await page.locator('.pick').first().click()
    assert.equal(await page.locator('#title').textContent(), query === '左ATFL' ? '距腓前韧带' : query)
  }
  assert.match(await page.locator('#cat').textContent(), /左侧/)
  assert.equal(await page.evaluate(() => atlasStats.calls), 0)
  assert.deepEqual([...delayed.requests].sort(), ['extra', 'inner', 'shell'])
  gates.extra.resolve()
  await page.locator('#labels .tag.on').waitFor()
  const rect = await page.locator('#field canvas').boundingBox()
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2)
  await page.mouse.wheel(0, -120)
  await page.waitForTimeout(400)
  const snapshot = () =>
    page.evaluate(() =>
      ['title', 'cat', 'zoomval']
        .map((id) => document.getElementById(id).textContent)
        .concat(document.querySelector('#list').scrollTop),
    )
  const before = await snapshot()
  gates.inner.resolve()
  gates.shell.resolve()
  await loaded(page)
  await page.waitForTimeout(450)
  assert.deepEqual(await snapshot(), before)
  assert.deepEqual(delayed.requests.sort(), ['extra', 'inner', 'shell'])
  await page.close()

  // A failed background package must leave the usable shell and labels in place.
  const damaged = await open({}, async (route, name, requests) => {
    if (name === 'inner' && requests.filter((n) => n === name).length === 1) {
      const raw = gunzipSync(readFileSync(join(__dirname, '..', chunks.inner.file)))
      raw[100] ^= 1
      await route.fulfill({ body: raw, contentType: 'application/octet-stream' })
      return true
    }
  })
  await damaged.page.goto(url)
  await damaged.page.locator('#status button').waitFor()
  await damaged.page.locator('#labels .tag.on').waitFor()
  await damaged.page.locator('#status button').click()
  await damaged.page.waitForFunction(() => atlasStats.frames.some((f) => f.calls > 1400))
  assert.deepEqual(damaged.requests, ['shell', 'inner', 'inner'])
  await damaged.page.close()

  const retry = await open({}, async (route, name, requests) => {
    if (name === 'extra' && requests.filter((n) => n === name).length === 1) {
      await route.fulfill({ status: 404 })
      return true
    }
  })
  await retry.page.goto(url + '#foot')
  await retry.page.locator('#status button').waitFor()
  await retry.page.waitForFunction(() => atlasStats.calls > 0)
  await retry.page.locator('#status button').click()
  await loaded(retry.page)
  await retry.page.locator('#labels .tag.on').waitFor()
  assert.deepEqual(retry.requests.sort(), ['extra', 'extra', 'shell'])
  await retry.page.close()

  execFileSync(process.execPath, [join(__dirname, '../src/build.cjs'), '--offline'])
  const offline = await open({ offline: true })
  await offline.page.goto(pathToFileURL(index).href)
  assert.match(
    await offline.page.locator('#status').textContent(),
    /GitHub Pages.*npm run preview.*npm run build:offline/,
  )
  const file = pathToFileURL(join(__dirname, '../dist/3d-anatomy-atlas-offline.html')).href
  await offline.page.goto(file + '#foot')
  await loaded(offline.page)
  await offline.page.locator('#labels .tag.on').waitFor()
  await offline.page.goto(file + '#compare')
  await loaded(offline.page)
  await offline.page.locator('#labels .tag.on').waitFor()
  await offline.page.close()
  console.log('Loading races, retry, offline rendering and request isolation passed.')
}

async function testPicking(page) {
  const anchor = await page.evaluate(() => {
    const tags = [...document.querySelectorAll('#labels .tag')]
    const i = tags.findIndex((node) => !node.classList.contains('on'))
    const box = document.querySelectorAll('#leaders circle')[i].getBoundingClientRect()
    window.savedRow = document.querySelector('#list .row')
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, name: tags[i].textContent }
  })
  await page.getByLabel('显示或关闭标注').click()
  await page.mouse.move(anchor.x, anchor.y)
  await page.mouse.down()
  const reads = () => page.evaluate(() => atlasStats.reads)
  const before = await reads()
  await page.mouse.move(anchor.x + 32, anchor.y)
  await page.mouse.move(anchor.x, anchor.y)
  await page.mouse.up()
  await page.waitForTimeout(350)
  assert.equal(await reads(), before, 'Automatic readback with labels disabled')
  await page.mouse.click(anchor.x, anchor.y)
  assert.equal(await reads(), before + 1)
  assert.ok((await page.locator('#title').textContent()).startsWith(anchor.name))
  assert.ok(await page.evaluate(() => savedRow.isConnected), 'Directory was rebuilt')
}

async function main() {
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    args: ['--disable-background-networking', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  const server = preview()
  try {
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    await testViewer(browser, 'http://127.0.0.1:' + server.address().port + prefix)
  } finally {
    server.close()
    server.closeAllConnections()
    await browser.close()
  }
}
main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
