// Going through a deck quickly: many pages on one dev server, each walking its
// own slides, waiting for a slide to come to rest instead of a fixed time.

import { availableParallelism } from 'node:os'

const wait = ms => new Promise(r => setTimeout(r, ms))

/** Pages at once: each mostly waits for its next frame, so more than processors */
export const PAGES = Math.min(16, availableParallelism() * 2)

/** Compile every slide before a page opens: one compiled later changes the
 *  deck's CSS, which all the open pages then read again */
export async function compile(url, slides) {
  const left = Array.from({ length: slides }, (_, i) => i + 1)
  const get = async (path) => {
    const response = await fetch(new URL(path, url))
    const text = await response.text()
    if (!response.ok) throw new Error(`${path}: ${response.status} ${text.slice(0, 500)}`)
    return text
  }
  const worker = async () => {
    for (let no = left.shift(); no; no = left.shift()) {
      // it only names the module that is the slide
      const [, slide] = (await get(`/@slidev/slides/${no}/md`)).match(/["']([^"']+__slidev_\d+\.md[^"']*)["']/) ?? []
      if (!slide) throw new Error(`slide ${no}: its module isn't where Slidev 53 has it`)
      await get(slide)
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker))
}

/** Slidev keeps the pages of a server on one slide: each posts where it is.
 *  Not with page.route: it slows every request down and turns the cache off. */
export const onItsOwn = page => page.addInitScript(() => {
  const send = window.fetch
  window.fetch = (to, options) => (String(to).includes('/@server-re') && options?.method === 'POST' ? Promise.resolve(new Response()) : send(to, options))
})

/** After a load: this page only gets `slides` ready ahead. Slidev loads and
 *  mounts the whole deck in every page 3 s after it opens. */
export async function keepTo(page, slides) {
  await page.waitForFunction(() => window.__slidev__?.nav?.slides?.length)
  await page.evaluate((own) => {
    for (const route of window.__slidev__.nav.slides) if (!own.includes(route.no)) route.meta.slide.frontmatter.preload = false
  }, slides)
}

/** The slides it keeps to, mounted now instead of in 3 s */
export const mountAhead = page => page.evaluate(() => {
  for (const route of window.__slidev__.nav.slides) {
    if (route.meta.preload === false) continue
    route.meta.__preloaded = true
    route.load()
  }
})

/** Until slide `no` is there, with its pictures and charts */
export const ready = (page, no) => page.waitForFunction((n) => {
  const slide = document.querySelector(`[data-slidev-no="${n}"]`)
  return slide?.querySelector('.slidev-layout') && !slide.querySelector('.slidev-slide-loading')
    && ![...slide.querySelectorAll('.echart')].some(e => !e.querySelector('svg, canvas'))
    && [...slide.querySelectorAll('img')].every(i => i.complete)
}, no, { timeout: 30000 })

/** (in the page) Resolves once slide `no` has looked the same for 5 frames on
 *  end (a change was seen to pause for 2 at most), its pictures there */
async function still(no) {
  const slide = document.querySelector(`[data-slidev-no="${no}"] .slidev-layout`)
  const state = () => {
    return [...slide.querySelectorAll('*')].map((el) => {
      const r = el.getBoundingClientRect()
      const s = getComputedStyle(el)
      return [r.x, r.y, r.width, r.height, s.opacity, s.visibility].join()
    }).join(';') + slide.textContent
  }
  const end = performance.now() + 3000 // what never stops is for the caller to report
  let last = state()
  for (let frames = 0; frames < 5 && performance.now() < end; frames++) {
    await new Promise(requestAnimationFrame)
    const now = state()
    if (now === last && [...slide.querySelectorAll('img')].every(i => i.complete)) continue
    last = now
    frames = 0
  }
}

/** `rested(no)`: until slide `no` has come to rest with nothing left to load
 *  (a formula's KaTeX changes it when it comes) */
export function watchRest(page) {
  const loading = new Set()
  let requests = 0
  page.on('request', (q) => { requests++; loading.add(q) })
  for (const end of ['requestfinished', 'requestfailed']) page.on(end, q => loading.delete(q))
  return async function rested(no) {
    const end = Date.now() + 5000 // a stream may never end
    for (let seen = -1; seen !== requests && Date.now() < end;) {
      while (loading.size && Date.now() < end) await wait(5)
      seen = requests
      await page.evaluate(still, no)
    }
  }
}

export const goTo = (page, no, clicks = 0) => page.evaluate(([n, c]) => window.__slidev__.nav.go(n, c), [no, clicks])
