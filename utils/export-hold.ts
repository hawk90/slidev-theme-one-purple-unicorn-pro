// `slidev export` waits for two things before it captures: that no
// .slidev-slide-loading is left (in the page, or with --per-slide inside the
// slide's [data-slidev-no] element), then that nothing says
// data-slidev-export-pending. The redraws (print-export.ts) hold the capture
// with both until the slides have settled and been redrawn. Slidev fails when
// either takes longer than its --timeout (30 s): so should a slide or a picture
// of the deck that doesn't come, rather than be missing without a word. Only
// what another site doesn't send is given up here.
//
// Slidev itself waits for the network to fall silent, which a server just
// started does while it compiles, long before the pictures are asked for.
// It looks once, right after the page loads, before the theme's code runs:
// the theme's index.html puts the first hold in the page for that, with a
// timer of its own in case this code never runs.

import { HIDDEN_SLIDE, LOADING_CLASS, PENDING_ATTR, SLIDE_NO_ATTR } from './slidev-dom'

const LOADING_MS = 15000 // then the second one holds: Slidev times each on its own
const PAGE_HOLD_ID = 'theme-export-hold'

const holds = new Set<HTMLElement>()
let holding = false
let limit: ReturnType<typeof setTimeout> | undefined

/** Outside an export: let go of index.html's hold at once */
export const removePageHold = () => document.getElementById(PAGE_HOLD_ID)?.remove()

/** Holding: a slide added now gets its own hold (addHold) */
export const isHolding = () => holding

export function addHold(parent: Element) {
  const hold = document.createElement('div')
  hold.className = LOADING_CLASS
  hold.style.display = 'none'
  parent.appendChild(hold)
  holds.add(hold)
}

/** Hold the page and every slide on it, until release() */
export function hold() {
  holding = true
  document.documentElement.setAttribute(PENDING_ATTR, '')
  const first = document.getElementById(PAGE_HOLD_ID)
  if (first) {
    first.removeAttribute('id') // its own timer no longer finds it
    holds.add(first)
  }
  else addHold(document.body)
  document.querySelectorAll(`[${SLIDE_NO_ATTR}]`).forEach(addHold)
  clearTimeout(limit)
  limit = setTimeout(removeHolds, LOADING_MS)
}

function removeHolds() {
  holds.forEach(h => h.remove())
  holds.clear()
}

export function release() {
  holding = false
  clearTimeout(limit)
  removeHolds()
  document.documentElement.removeAttribute(PENDING_ATTR)
}

const shown = (selector: string) =>
  [...document.querySelectorAll<HTMLElement>(selector)].filter(el => !el.closest(HIDDEN_SLIDE))

/** The shown slides have their content: Slidev shows nothing for a slide still
 *  compiling, then its own loading placeholder (not our holds) */
export function slidesLoaded() {
  const slides = shown(`[${SLIDE_NO_ATTR}]`)
  return slides.length > 0
    && slides.every(slide => [...slide.children].some(c => !holds.has(c as HTMLElement)))
    && shown(`.${LOADING_CLASS}`).every(el => holds.has(el))
}

const SILENT_MS = 8000

/** `wanted`, or that nothing at all has arrived for SILENT_MS */
function orSilence(wanted: Promise<unknown>) {
  return new Promise<void>((done) => {
    let timer = setTimeout(over, SILENT_MS)
    const arrivals = new PerformanceObserver(() => {
      clearTimeout(timer)
      timer = setTimeout(over, SILENT_MS)
    })
    function over() {
      clearTimeout(timer)
      arrivals.disconnect()
      done()
    }
    arrivals.observe({ type: 'resource' })
    wanted.then(over, over)
  })
}

/** The fonts of what is on the page have loaded; they come from another site */
export function fontsLoaded() {
  document.body.getBoundingClientRect() // a font is asked for as its text is laid out
  return orSilence(document.fonts.ready)
}

const isOwn = (picture: HTMLImageElement) => new URL(picture.currentSrc || picture.src, location.href).origin === location.origin

/** The shown pictures have loaded, or failed to. (A lazy one far down the page
 *  isn't even asked for) */
export async function picturesLoaded() {
  const pictures = (shown('img') as HTMLImageElement[]).filter(el => !el.complete && el.loading !== 'lazy')
  const over = (some: HTMLImageElement[]) => Promise.all(some.map(picture => new Promise((then) => {
    picture.addEventListener('load', then, { once: true })
    picture.addEventListener('error', then, { once: true })
  })))
  const others = pictures.filter(picture => !isOwn(picture))
  await Promise.all([over(pictures.filter(isOwn)), others.length && orSilence(over(others))])
}
