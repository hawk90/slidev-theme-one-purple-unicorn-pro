// A deck of the cases, served by Slidev, and a page to go through it.

import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import { themeRoot } from '../../scripts/lib/cli.mjs'
import { startDevServer } from '../../scripts/lib/shots.mjs'
import { narrow, slides } from './cases.mjs'
import { look } from './page.mjs'

const example = path.join(themeRoot, 'example') // its node_modules and pictures
const VIEW = { width: 980, height: 552 }

/** Each case with its page number */
const number = slides => slides.map((s, i) => ({ ...s, no: i + 2, title: `${s.component}: ${s.name}` }))
export const numbered = number(slides)
export const numberedNarrow = number(narrow)

const wait = ms => new Promise(r => setTimeout(r, ms))

const failures = path.join(themeRoot, 'test/browser/failures')

/** Serve the cases; `open({ scheme, reduced })` gives a page on them */
export async function serve(port, deck = slides) {
  // A folder of its own, for a Vite cache of its own: servers that start
  // together on a clean machine replace each other's shared one, and a page
  // that asks for a file at that moment (504) never opens
  const dir = path.join(example, `.cases-${process.pid}-${port}`)
  fs.mkdirSync(dir)
  fs.symlinkSync('../public', path.join(dir, 'public'))
  fs.writeFileSync(path.join(dir, 'vite.config.mjs'), `export default { cacheDir: ${JSON.stringify(path.join(dir, '.vite'))} }\n`)
  const head = '---\ntheme: ../../\ntitle: Cases\nfonts:\n  provider: none\n---\n\n# Cases\n\n'
  fs.writeFileSync(path.join(dir, 'slides.md'), head + deck.map(s => s.markdown).join('\n'))
  const remove = () => fs.rmSync(dir, { recursive: true, force: true })
  process.once('exit', remove)
  const server = await startDevServer({ cwd: dir, port })
  const browser = await chromium.launch()
  const url = `http://localhost:${server.port}`

  async function open({ scheme = 'light', reduced = true } = {}) {
    const context = await browser.newContext({ viewport: VIEW, colorScheme: scheme, reducedMotion: reduced ? 'reduce' : 'no-preference' })
    const page = await context.newPage()
    const messages = []
    page.on('pageerror', e => messages.push(e.message))
    page.on('console', (m) => { if (m.type() === 'error' || /Vue warn|\[theme\] fit/.test(m.text())) messages.push(m.text()) })

    const ready = no => page.waitForFunction((n) => {
      const slide = document.querySelector(`[data-slidev-no="${n}"]`)
      return slide?.querySelector('.slidev-layout') && !slide.querySelector('.slidev-slide-loading') && ![...slide.querySelectorAll('.echart')].some(e => !e.querySelector('svg, canvas')) && [...slide.querySelectorAll('img')].every(i => i.complete)
    }, no, { timeout: 30000 })
    /** What was said since the last call, without what no slide is to blame for */
    const said = () => messages.splice(0).filter(m => !/wake ?lock|WakeLock|Failed to load resource|ResizeObserver loop/i.test(m)).map(m => m.split('\n')[0].slice(0, 200))

    return {
      page, ready, said,
      /** Load the slide at a click */
      async load(no, clicks = 0) {
        await page.goto(`${url}/${no}${clicks ? `?clicks=${clicks}` : ''}`)
        await ready(no)
        await wait(250)
      },
      /** Walk there, as a talk does */
      async go(no, clicks = 0) {
        await page.evaluate(([n, c]) => window.__slidev__.nav.go(n, c), [no, clicks])
        await ready(no)
        await wait(reduced ? 120 : 60)
      },
      /** The whole deck as an export draws it */
      async exported() {
        await page.goto(`${url}/export`)
        await page.addStyleTag({ content: '.print-slide-container { border: 0 !important; }' }) // the preview's, not the export's
        await ready(deck.length + 1)
        await page.waitForFunction(() => !document.querySelector('.slidev-slide-loading'), null, { timeout: 60000 })
      },
      look: no => page.evaluate(look, no),
      /** Until nothing moves there any more, but what never ends */
      settled: no => page.waitForFunction(n => document.getAnimations().every(a => a.playState !== 'running'
        || a.effect?.getTiming().iterations === Infinity || !a.effect?.target?.closest(`[data-slidev-no="${n}"]`)), no, { timeout: 8000 }),
      wait,
      /** Run `check`; when it fails, keep a picture of the page (CI uploads them) */
      async keeping(title, check) {
        try { await check() }
        catch (e) {
          fs.mkdirSync(failures, { recursive: true })
          await page.screenshot({ path: path.join(failures, `${scheme} ${title}.png`.replace(/[^\w.-]+/g, '-')) }).catch(() => {})
          throw e
        }
      },
      clicks: () => page.evaluate(() => window.__slidev__.nav.clicksTotal),
      close: () => context.close(),
    }
  }
  async function close() {
    await browser.close()
    server.stop()
    remove()
  }
  return { open, close }
}
