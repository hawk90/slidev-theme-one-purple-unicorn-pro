// `slidev export` waits for .slidev-slide-loading to be removed before it
// captures: in the page, or with --per-slide inside the slide's
// [data-slidev-no] element. The redraws (print-export.ts) hold the capture
// until the slides have settled and been redrawn, at most HOLD_MS: a slide that
// never comes or a font that never loads must not stall it. One that comes later
// than that is held again.
// It looks once, right after the page loads, before the theme's code runs:
// the theme's index.html puts the first hold in the page for that, with a
// timer of its own in case this code never runs.

import { HIDDEN_SLIDE, LOADING_CLASS, SLIDE_NO_ATTR } from './slidev-dom'

const HOLD_MS = 15000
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
  const first = document.getElementById(PAGE_HOLD_ID)
  if (first) {
    first.removeAttribute('id') // its own timer no longer finds it
    holds.add(first)
  }
  else addHold(document.body)
  document.querySelectorAll(`[${SLIDE_NO_ATTR}]`).forEach(addHold)
  extendHold()
}

/** HOLD_MS from now, when there is a hold */
export function extendHold() {
  if (!holding) return
  clearTimeout(limit)
  limit = setTimeout(release, HOLD_MS)
}

export function release() {
  holding = false
  clearTimeout(limit)
  holds.forEach(h => h.remove())
  holds.clear()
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

const PICTURES_MS = 8000 // under HOLD_MS: the redraws come after

/** The shown pictures have loaded, or failed to; one that never answers is
 *  given up. (A lazy one far down the page isn't even asked for) */
export function picturesLoaded() {
  const pictures = shown('img').filter(el => !(el as HTMLImageElement).complete && (el as HTMLImageElement).loading !== 'lazy')
  const giveUp = AbortSignal.timeout(PICTURES_MS)
  return Promise.all(pictures.map(picture => new Promise<unknown>((done) => {
    picture.addEventListener('load', done)
    picture.addEventListener('error', done)
    giveUp.addEventListener('abort', done)
  })))
}
