// A deck of the cases, served by Slidev, and a page to go through it.

import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import { themeRoot } from '../../scripts/lib/cli.mjs'
import { startDevServer } from '../../scripts/lib/shots.mjs'
import { compile, goTo, keepTo, mountAhead, onItsOwn, ready as readyOn, watchRest } from '../../scripts/lib/walk.mjs'
import { narrow, slides } from './cases.mjs'
import { look } from './page.mjs'

const example = path.join(themeRoot, 'example') // its node_modules and pictures
const VIEW = { width: 980, height: 552 }

/** Each case with its page number */
const number = slides => slides.map((s, i) => ({ ...s, no: i + 2, title: `${s.component}: ${s.name}` }))
export const numbered = number(slides)
export const numberedNarrow = number(narrow)

/** What a part of the cases is called */
export const named = cases => `${cases[0].title} to ${cases.at(-1).title}`

/** For a suite whose tests share a page (they'd inherit the outer concurrency) */
export const SERIAL = { concurrency: 1 }

const failures = path.join(themeRoot, 'test/browser/failures')

/** Serve the cases; `open(cases, { scheme, reduced })` gives a page for some of them */
export async function serve(port, deck = slides) {
  // A folder of its own, for a Vite cache of its own: servers that start
  // together on a clean machine replace each other's shared one, and a page
  // that asks for a file at that moment (504) never opens
  const dir = path.join(example, `.cases-${process.pid}-${port}`)
  fs.mkdirSync(dir)
  fs.symlinkSync('../public', path.join(dir, 'public'))
  // `?late=9000` is answered 9 s later (Playwright drops a request that is held for long)
  fs.writeFileSync(path.join(dir, 'vite.config.mjs'), `export default {
  cacheDir: ${JSON.stringify(path.join(dir, '.vite'))},
  plugins: [{ name: 'late', configureServer: ({ middlewares }) => {
    middlewares.use((req, _, next) => setTimeout(next, Number(/[?&]late=(\\d+)/.exec(req.url)?.[1] ?? 0)))
  } }],
}\n`)
  const head = '---\ntheme: ../../\ntitle: Cases\nfonts:\n  provider: none\n---\n\n# Cases\n\n'
  fs.writeFileSync(path.join(dir, 'slides.md'), head + deck.map(s => s.markdown).join('\n'))
  const remove = () => fs.rmSync(dir, { recursive: true, force: true })
  process.once('exit', remove)
  const server = await startDevServer({ cwd: dir, port })
  const browser = await chromium.launch()
  const url = `http://localhost:${server.port}`

  async function open(cases, { scheme = 'light', reduced = true } = {}) {
    const context = await browser.newContext({ viewport: VIEW, colorScheme: scheme, reducedMotion: reduced ? 'reduce' : 'no-preference' })
    const page = await context.newPage()
    await onItsOwn(page)
    const messages = []
    page.on('pageerror', e => messages.push(e.message))
    page.on('console', (m) => { if (m.type() === 'error' || /Vue warn|\[theme\] fit/.test(m.text())) messages.push(m.text()) })

    const ready = no => readyOn(page, no)
    const rested = watchRest(page)
    /** What was said since the last call, without what no slide is to blame for */
    const said = () => messages.splice(0).filter(m => !/wake ?lock|WakeLock|Failed to load resource|ResizeObserver loop/i.test(m)).map(m => m.split('\n')[0].slice(0, 200))

    return {
      page, ready, said,
      /** Load the slide at a click */
      async load(no, clicks = 0) {
        await page.goto(`${url}/${no}${clicks ? `?clicks=${clicks}` : ''}`)
        await keepTo(page, cases.map(s => s.no))
        await ready(no)
        await rested(no)
      },
      /** All its slides mounted, as in a talk that has run for a few seconds: a
       *  slide not mounted yet can't be gone to at a click (it has none) */
      async ahead() {
        await mountAhead(page)
        await page.waitForFunction(own => own.every(no => document.querySelector(`[data-slidev-no="${no}"] .slidev-layout`)), cases.map(s => s.no))
      },
      /** Walk there, as a talk does */
      async go(no, clicks = 0) {
        await goTo(page, no, clicks)
        await ready(no)
        if (reduced) await rested(no)
      },
      /** Slides as an export draws them */
      async exported(from, to) {
        await page.goto(`${url}/export?range=${from}-${to}`)
        await page.addStyleTag({ content: '.print-slide-container { border: 0 !important; }' }) // the preview's, not the export's
        await ready(to)
        await page.waitForFunction(() => !document.querySelector('.slidev-slide-loading, [data-slidev-export-pending]'), null, { timeout: 60000 })
        await rested(to)
      },
      look: no => page.evaluate(look, no),
      /** Until nothing moves there any more, but what never ends */
      async settled(no) {
        await page.waitForFunction(n => !document.querySelector(`[data-slidev-no="${n}"] [aria-busy="true"]`) && document.getAnimations().every(a => a.playState !== 'running'
          || a.effect?.getTiming().iterations === Infinity || !a.effect?.target?.closest(`[data-slidev-no="${n}"]`)), no, { timeout: 8000 })
        await rested(no)
      },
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
  try { await compile(url, deck.length + 1) }
  catch (e) {
    await close()
    throw e
  }
  return { open, close }
}
