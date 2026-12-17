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
