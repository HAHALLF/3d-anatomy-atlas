// Exercise the shipped file under file://. No local server or remote data is needed.
const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { join } = require('node:path')
const { pathToFileURL } = require('node:url')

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
    const checkStretch = async (name) => {
      await stretchPanel.waitFor()
      assert.equal(await text('stretch-name'), name)
      assert.equal(await text('title'), name)
      assert.ok(await stretchPanel.evaluate((el) => el.scrollWidth <= el.clientWidth))
      assert.doesNotMatch(await text('stretch-steps'), /[{}]/)
      assert.match(await page.locator('#stretch-source').getAttribute('href'), /^https:\/\//)
      const poses = page.locator('#stretch-figure svg.pose')
      assert.equal(await poses.count(), 2)
      // Both poses must resolve to SVG symbols in the offline file.
      assert.ok(
        await poses.evaluateAll((figures) =>
          figures.every((figure) => {
            const href = figure.querySelector('use')?.getAttribute('href')
            return href?.startsWith('#') && document.getElementById(href.slice(1))
          }),
        ),
        'Missing pose for ' + name,
      )
    }
    await page.locator('#title').filter({ hasText: '大菱形肌' }).waitFor()
    await openStretch.click()
    await checkStretch('大菱形肌')
    assert.ok(await page.locator('#stretch-both').isVisible())
    assert.ok(await page.locator('#stretch-sides').isHidden())
    await page.locator('#stretch-close').click()
    await stretchPanel.waitFor({ state: 'hidden' })

    await page.goto(url + '#stretch')
    await checkStretch('肩胛提肌')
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
    await checkStretch('肩胛提肌')

    await page.setViewportSize({ width: 1280, height: 820 })
    await checkStretch('肩胛提肌')
    for (const name of ['斜方肌上束', '大菱形肌', '三角肌肩胛冈部', '肩胛提肌']) {
      await page.locator('#stretch-next').click()
      await checkStretch(name)
    }
    await page.locator('#stretch-close').click()
    for (const muscle of ['小菱形肌', '斜方肌中束']) {
      await page.locator('#query').fill(muscle)
      await page.locator('.pick').first().click()
      await openStretch.click()
      await checkStretch(muscle)
      assert.equal(await text('stretch-move'), '双手前伸')
      await page.locator('#stretch-close').click()
    }
    await openStretch.click()
    await page.goto(url + '#foot')
    await stretchPanel.waitFor({ state: 'hidden' })
    await openStretch.waitFor({ state: 'hidden' })
    assert.equal(await text('title'), '距腓前韧带')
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
