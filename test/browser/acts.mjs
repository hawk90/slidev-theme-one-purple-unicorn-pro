// What a presenter does with a component: keys, clicks, waiting, stepping on.

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { SERIAL } from './deck.mjs'

const slide = (title, body) => ({ title, markdown: `---\ntransition: none\n---\n\n# ${title}\n\n${body}\n` })
const slides = [
  slide('Start', ''),
  slide('Live', '<LiveDemo src="/logo.svg" video="/demo-loop.mp4" :timeout="600" height="8rem" />'),
  slide('Pictures', '<img src="/demo-loop.jpg" class="lightbox" width="100">\n\n<Interactive image="/demo-loop.jpg" alt="Demo" dialog width="200px"><p>Live</p></Interactive>'),
  { title: 'Poster', markdown: '---\nlayout: poster\ntransition: none\n---\n\n# <SwapText :words="[\'짧게\', \'아주 길고 긴 단어\']" />\n' },
  { title: 'Document', markdown: `---\nlayout: document\ntransition: none\n---\n\n${['A', 'B', 'C'].map(h => `## ${h}\n\n${'Some text.\n\n'.repeat(9)}`).join('')}` },
  slide('Break', '<Countdown :minutes="1" />'),
  slide('EChart', '<EChart :option="{ xAxis: { data: [1, 2] }, yAxis: {}, series: [{ type: \'bar\', data: [3, 5] }] }" />'),
  { title: 'Long', markdown: `---\nfit: true\ntransition: none\n---\n\n# Long\n\n${'A line.\n\n'.repeat(16)}` },
]
export const acts = slides.map((s, i) => ({ ...s, no: i + 2 }))
const no = Object.fromEntries(acts.map(s => [s.title, s.no]))

export const testActs = deck => describe('what a presenter does', SERIAL, () => {
  let view
  const there = selector => view.page.locator(selector).count()
  const gone = selector => view.page.waitForFunction(s => !document.querySelector(s), selector, { timeout: 3000 })
  const page = () => view.page.evaluate(() => window.__slidev__.nav.currentPage)
  before(async () => {
    view = await deck().open(acts, { reduced: false })
    await view.load(no.Start)
    await view.ahead()
  })
  after(() => view?.close())

  it('a live page waits for its slide before it counts as offline', async () => {
    await view.page.waitForTimeout(900) // longer than its timeout
    await view.go(no.Live)
    await view.page.waitForSelector('.ld-live', { timeout: 3000 })
    assert.equal(await there('.live-demo video'), 0)
  })
  it('the lightbox closes on Enter, and with its slide', async () => {
    await view.go(no.Pictures)
    await view.page.click('img.lightbox')
    await view.page.keyboard.press('Enter')
    await gone('.lightbox-overlay')
    await view.page.click('img.lightbox')
    assert.equal(await there('.lightbox-overlay'), 1)
    await view.go(no.Break)
    await gone('.lightbox-overlay')
  })
  it('a dialog opens from the keyboard, keeps its keys and closes with its slide', async () => {
    await view.go(no.Pictures)
    await view.page.locator('.ia-still').press('Enter')
    await view.page.waitForSelector('.ia-dialog')
    await view.page.keyboard.press('ArrowRight')
    assert.equal(await page(), no.Pictures)
    await view.go(no.Break)
    await gone('.ia-dialog')
  })
  it('a poster keeps in its slide when its word changes', async () => {
    await view.go(no.Poster)
    await view.page.evaluate(() => window.__slidev__.nav.next())
    await view.page.waitForFunction(() => {
      const [title, slide] = ['.poster h1', '.poster'].map(s => document.querySelector(s))
      return title.innerText.includes('아주') && title.offsetWidth > slide.clientWidth / 2 && title.offsetWidth <= slide.clientWidth
    }, null, { timeout: 4000 })
  })
  it('a document gone back to shows the section its clicks are at', async () => {
    await view.go(no.Break)
    await view.page.evaluate(() => window.__slidev__.nav.prev())
    await view.page.waitForFunction(() => {
      const body = document.querySelector('.doc-body')
      const last = [...body.querySelectorAll('h2')].at(-1)
      return document.querySelector('.doc-rail-active')?.innerText.includes('C')
        && last.getBoundingClientRect().top < body.getBoundingClientRect().bottom - 50
    }, null, { timeout: 4000 })
  })
  it('an export waits for a picture that comes late', async () => {
    const own = await deck().open(acts)
    await own.load(no.Start)
    await own.page.route('**/demo-loop.jpg', async (route) => {
      await new Promise(done => setTimeout(done, 9000)) // nothing else arrives meanwhile
      await route.continue()
    })
    await own.page.goto(new URL(`/export?range=${no.Pictures}`, own.page.url()).href)
    const there = await own.page.waitForFunction(() => {
      const picture = document.querySelector('.print-slide-container img.lightbox')
      return picture && !document.querySelector('.slidev-slide-loading, [data-slidev-export-pending]') && { complete: picture.complete }
    }, null, { timeout: 20000 })
    assert.deepEqual(await there.jsonValue(), { complete: true })
    await own.close()
  })
  for (const [where, open] of [['', own => own.load(no.Long)], [' in an export', own => own.exported(no.Long, no.Long)]]) {
    it(`a slide is fitted again when a style comes late${where}`, async () => {
      const own = await deck().open(acts)
      await own.load(no.Start)
      await open(own)
      const zoom = () => Number(document.querySelector(`[data-slidev-no="${window.long}"] .slidev-layout p`).style.zoom)
      await own.page.evaluate((n) => { window.long = n }, no.Long)
      await own.page.waitForFunction(zoom)
      const before = await own.page.evaluate(zoom)
      await own.page.evaluate(() => { document.querySelector('style[data-vite-dev-id$="__uno.css"]').textContent += '.slidev-layout p { padding: 0.6rem 0 }' })
      await own.page.waitForFunction(`(${zoom})() < ${before} && !document.querySelector('[data-slidev-export-pending]')`, null, { timeout: 5000 })
      await own.close()
    })
  }
  it('a countdown goes by the clock, not by its ticks', async () => {
    await view.go(no.Break)
    const [before, after] = await view.page.evaluate(async () => {
      const read = () => document.querySelector('.countdown-time').textContent.split(':').reduce((sum, n) => sum * 60 + Number(n), 0)
      const before = read()
      const real = Date.now
      Date.now = () => real() + 20_000
      await new Promise(r => setTimeout(r, 500))
      Date.now = real
      return [before, read()]
    })
    assert.ok(before - after >= 20 && before - after <= 22, `${before} to ${after}`)
  })
  it('an EChart is drawn in the overview too', async () => {
    await view.go(no.Start)
    await view.page.keyboard.press('o')
    await view.page.waitForFunction(() => [...document.querySelectorAll('.echart')].some(e => !e.closest('#slideshow') && e.querySelectorAll('svg path').length > 3), null, { timeout: 5000 })
  })
})
