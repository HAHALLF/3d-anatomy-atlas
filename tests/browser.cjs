// Exercise the shipped file under file://. No local server or remote data is needed.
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

async function main() {
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    args: ['--disable-background-networking', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 820 }, offline: true })
    page.setDefaultTimeout(25000)
    const errors = [],
      requests = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) requests.push(r.url())
    })
    const url = pathToFileURL(join(__dirname, '..', 'index.html')).href
    const text = (id) => page.locator('#' + id).textContent()
    const pick = (section, name) =>
      page
        .locator('#' + section)
        .getByText(name, { exact: true })
        .click()

    await page.goto(url + '#foot')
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
    // Equal SVG scales alone cannot catch a torso that was distorted in the artwork.
    // All three stages must reference the same stationary body without a transform.
    const checkProportions = async (selector, body) => {
      const shared = await page.locator(selector + ' svg.pose > use').evaluateAll(
        (poses, body) =>
          poses.every((pose) => {
            const drawing = document.querySelector(pose.getAttribute('href'))
            return drawing.querySelector(':scope > use[href="#' + body + '"]:not([transform])')
          }),
        body,
      )
      assert.ok(shared, 'Missing fixed torso: ' + body)
      const scales = await page.locator(selector + ' svg.pose').evaluateAll((figures) =>
        figures.map((figure) => {
          const { a, b, c, d } = figure.querySelector('use').getScreenCTM()
          const sx = Math.hypot(a, b),
            sy = Math.hypot(c, d)
          const box = figure.getBBox(),
            view = figure.viewBox.baseVal
          if (
            Math.abs(sx - sy) > 0.001 ||
            !box.width ||
            !box.height ||
            box.x < view.x ||
            box.y < view.y ||
            box.x + box.width > view.x + view.width ||
            box.y + box.height > view.y + view.height
          )
            return 0
          return sx
        }),
      )
      assert.equal(scales.length, 3)
      assert.ok(
        scales.every((s) => s > 0 && Math.abs(s - scales[0]) < 0.001),
        selector + ': stretched, cropped or inconsistent poses',
      )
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
      assert.equal(await page.locator('#exercise-credit').isVisible(), !!move.frames)
      // Resolve every local SVG symbol, in instruction order, including reversed source frames.
      const frames =
        move.frames || (move.poses.length === 3 ? ['start', 'middle', 'end'] : ['start', 'end'])
      assert.ok(frames.length === 2 || frames.length === 3)
      assert.deepEqual(
        await page.locator('#stretch-figure svg.pose').evaluateAll((figures) =>
          figures.map((figure) => {
            const href = figure.querySelector('use')?.getAttribute('href')
            return href?.startsWith('#') && document.getElementById(href.slice(1))?.id
          }),
        ),
        frames.map((frame) => 'pose-' + id + '-' + frame),
        'Incorrect poses for ' + move.name,
      )
    }
    await page.locator('#title').filter({ hasText: '大菱形肌' }).waitFor()
    await openStretch.click()
    await checkExercise('reach', '大菱形肌')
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
    const firstPose = page.locator('#stretch-figure svg.pose use').first()
    assert.equal(await firstPose.getAttribute('transform'), null)
    await page.locator('#stretch-left').click()
    assert.equal(await page.locator('#stretch-left').getAttribute('aria-pressed'), 'true')
    assert.match(await text('cat'), /左侧/)
    assert.match(await text('stretch-steps'), /右侧胸前/)
    assert.match(await firstPose.getAttribute('transform'), /scale\(-1 1\)/)
    await page.locator('#stretch-zoom').click()
    await largeFigure.waitFor()
    await page.keyboard.press('Escape')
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
        await checkProportions('#stretch-figure', 'pt-base')
        await page.locator('#stretch-zoom').click()
        await checkProportions('#stretch-expanded', 'pt-base')
        await page.locator('#stretch-shrink').click()
      }
    }
    await page.goto(url + '#strength/face-pull')
    await checkExercise('face-pull', '三角肌肩胛冈部')
    await pick('exercise-targets', '冈下肌')
    await checkExercise('face-pull', '冈下肌')
    assert.equal(await page.locator('#exercise-targets [aria-pressed="true"]').textContent(), '冈下肌')

    await page.goto(url + '#strength/one-arm-dumbbell-row')
    await checkExercise('one-arm-dumbbell-row', '背阔肌')
    assert.equal(await firstPose.getAttribute('transform'), null)
    await page.locator('#stretch-left').click()
    assert.match(await text('cat'), /左侧/)
    assert.match(await text('stretch-steps'), /左肘/)
    const mirror = 'translate(512 0) scale(-1 1)'
    assert.equal(await firstPose.getAttribute('transform'), mirror)
    await page.locator('#stretch-zoom').click()
    await largeFigure.waitFor()
    assert.match(await text('stretch-large-title'), /左侧背阔肌.*单臂哑铃划船/)
    assert.equal(await largeFigure.locator(`svg.pose use[transform="${mirror}"]`).count(), 3)
    await page.locator('#stretch-shrink').click()
    assert.ok(await stretchPanel.isVisible())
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
    await page.locator('#exercise-contents').click()
    const catalogSearch = page.locator('#exercise-search')
    await pick('exercise-regions', '全身')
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
    await checkProportions('#stretch-figure', 'bd-torso')
    await page.locator('#stretch-zoom').click()
    await checkProportions('#stretch-expanded', 'bd-torso')
    await page.locator('#stretch-shrink').click()
    await page.goto(url + '#stretch/bent-calf-wall')
    await checkExercise('bent-calf-wall')
    await page.locator('#stretch-left').click()
    await toggleModel.click()
    await page.locator('#labels .tag.on').filter({ hasText: '比目鱼肌' }).waitFor()
    assert.match(await text('cat'), /左侧/)
    await toggleModel.click()
    await page.goto(url + '#strength/thumb-putty')
    await checkExercise('thumb-putty')
    await page.setViewportSize({ width: 1280, height: 820 })
    await page.goto(url + '#compare')
    await page.locator('#title').filter({ hasText: '大菱形肌' }).waitFor()
    await page.locator('#labels .tag.on').waitFor()
    assert.match(await text('title'), /菱形肌|肩胛提肌/)
    await page.locator('#about').click()
    await page.locator('#help[open]').waitFor()
    assert.match(await text('help'), /MIT License/)
    assert.deepEqual(errors, [])
    assert.deepEqual(requests, [])
    console.log('Offline rendering, picking, search, views and mobile controls passed.')
  } finally {
    await browser.close()
  }
}
main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
