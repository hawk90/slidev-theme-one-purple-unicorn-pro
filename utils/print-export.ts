// PDF/PNG export: effects that PDF viewers draw wrongly are redrawn as images:
// gradient text (print-gradient-text.ts), masked border rings and blurred
// shadows (print-effects.ts). The capture waits for the redraws
// (export-hold.ts); html.print-mode itself is print-mode.ts.

import { fitMarked } from './autofit'
import { GRADIENT_DONE, isGradientText, materializePseudo, PSEUDO, redrawGradientText, solidifyGradientText } from './print-gradient-text'
import type { TextShadowJob } from './print-effects'
import { redrawBoxShadow, redrawRing, redrawTextShadows, RING_DONE, textShadowJob } from './print-effects'
import { canRedraw, noPseudoClass } from './print-canvas'
import { isPrintMode, onPrintModeChange } from './print-mode'
import { addHold, extendHold, hold, isHolding, release, picturesLoaded, removePageHold, slidesLoaded } from './export-hold'
import { CHROME_CLASS } from './layouts'
import { record, undoAll } from './dom-journal'
import { HIDDEN_SLIDE, LAYOUT_CLASS, LOADING_CLASS, SLIDE_NO_ATTR } from './slidev-dom'
import { nextTick } from 'vue'
import { katexSettled } from './rich-text'

const OWN = 'canvas.print-gradient-text, canvas.print-ring, canvas.print-shadows'
// Slide content and the theme's slide chrome (global-top / global-bottom)
const SLIDE = `.${LAYOUT_CLASS}, .${CHROME_CLASS}`

// The elements of the slides in `root` (itself included) that are shown
function slideElements(root: Element | Document): HTMLElement[] {
  const inSlide = root instanceof Element && root.closest(SLIDE)
  const slides = inSlide ? [root] : [...root.querySelectorAll(SLIDE)].filter(s => !s.parentElement?.closest(SLIDE))
  return slides
    .filter(s => !s.closest(HIDDEN_SLIDE))
    .flatMap(s => [s, ...s.querySelectorAll('*')])
    .filter(el => !el.matches(OWN)) as HTMLElement[]
}

// Every redraw step only replaces an effect once its image is complete, so a
// step that fails leaves that effect to the CSS; the others carry on
let failures = 0
function attempt(step: () => void) {
  try {
    step()
  }
  catch (e) {
    report(e)
  }
}
function report(e: unknown) {
  if (failures++ < 3) console.warn('[theme] PDF export: an effect is left as CSS:', e)
}

// Pseudo-elements: gradient ones become real elements, masked rings images
function redrawPseudos(el: HTMLElement) {
  if (el.hasAttribute(PSEUDO) || el.closest(`[${GRADIENT_DONE}]`)) return
  for (const which of ['::before', '::after'] as const) {
    if (el.classList.contains(noPseudoClass(which))) continue
    const ps = getComputedStyle(el, which)
    if (ps.content === 'none') continue
    attempt(() => materializePseudo(el, which, ps))
    if (!el.hasAttribute(RING_DONE)) attempt(() => redrawRing(el, which, ps))
  }
}

function redrawEffects(root: Element | Document) {
  slideElements(root).forEach(redrawPseudos)
  // Then each element once: its box shadow, its gradient text, and its text
  // shadow, which is drawn after all are read (see redrawTextShadows)
  const textShadows: TextShadowJob[] = []
  for (const el of slideElements(root)) {
    const s = getComputedStyle(el)
    attempt(() => redrawBoxShadow(el, s))
    const job = textShadowJob(el, s)
    if (job) textShadows.push(job)
    // Document order: an outer gradient element is redrawn with its
    // children's text before the children come up, so they are skipped
    if (isGradientText(s) && !editable && !el.closest(`[${GRADIENT_DONE}]`)) attempt(() => redrawGradientText(el, s))
  }
  redrawTextShadows(textShadows, report)
}

function redraw(roots: (Element | Document)[]) {
  fitMarked(document) // `fit: true` slides shrink first (utils/autofit.ts)
  record(() => roots.forEach(redrawEffects))
}

let editable = false

// `slidev export --format pptx-editable` loads the same ?print page as a PDF
// export; what tells it apart is the style it adds right before it reads the
// DOM. The observer runs before that read (a separate call into the page).
const PPTX_EDITABLE_STYLE = 'animation-play-state: paused !important'
function watchEditableExport() {
  new MutationObserver((mutations) => {
    if (editable) return
    for (const m of mutations) {
      for (const n of m.addedNodes) {
        if (n instanceof HTMLStyleElement && n.textContent?.includes(PPTX_EDITABLE_STYLE)) {
          editable = true
          attempt(() => solidifyGradientText(document))
          return
        }
      }
    }
  }).observe(document.head, { childList: true })
}

// `slidev export --dark` switches the color scheme after the page has
// loaded, possibly after a pass: the redraws then hold light-mode colors
// (shadows, gradients). onChange undoes them and runs a full pass again.
function watchColorScheme(onChange: () => void) {
  let dark = document.documentElement.classList.contains('dark')
  new MutationObserver(() => {
    const now = document.documentElement.classList.contains('dark')
    if (now === dark) return
    dark = now
    onChange()
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
}

// Calls back with the elements the page gets (not the theme's own), and with a
// slide that is shown now: in hash router mode `--per-slide` stays on one page
function watchContent(onNew: (els: Element[]) => void) {
  const isContent = (n: Node): n is Element =>
    n instanceof Element && !n.matches(`${OWN}, [${PSEUDO}], .${LOADING_CLASS}`)
  const shown = ({ target, oldValue }: MutationRecord) => {
    const slide = target as Element
    return slide.matches(`[${SLIDE_NO_ATTR}]`) && !slide.matches(HIDDEN_SLIDE) && /display: none/.test(oldValue ?? '')
  }
  new MutationObserver((mutations) => {
    const els = mutations.flatMap(m => (m.type === 'childList' ? [...m.addedNodes].filter(isContent) : shown(m) ? [m.target as Element] : []))
    if (els.length) onNew(els)
  }).observe(document.body, { childList: true, subtree: true, attributeFilter: ['style'], attributeOldValue: true })
}

const SETTLE_MS = 300

// Redraws: a full pass once the slides have settled, then only what is added
// or shown later (e.g. another range on the browser export page).
function start() {
  watchEditableExport()
  hold()

  let added: Set<Element> | null = null // null until the full pass
  let timer: number | undefined
  const schedule = () => {
    clearTimeout(timer)
    timer = window.setTimeout(() => run().catch(report).then(waiting => waiting || release()), SETTLE_MS)
  }

  /** True: still waiting for the slides, keep holding */
  async function run() {
    await document.fonts.ready
    if (!isPrintMode() || !canRedraw()) return false
    if (added) {
      await picturesLoaded()
      const roots = [...added].filter((r, _, all) => r.isConnected && !all.some(o => o !== r && o.contains(r)))
      added.clear()
      redraw(roots)
      return false
    }
    if (!slidesLoaded()) {
      schedule() // still compiling (Slidev shows nothing, then its own loading)
      return true
    }
    extendHold()
    // KaTeX loads on demand (rich-text.ts): let the props' math render
    await katexSettled()
    await nextTick()
    await picturesLoaded()
    added = new Set()
    redraw([document])
    return false
  }

  watchContent((els) => {
    if (!added && !isHolding()) hold() // later than the hold lasted
    for (const el of els) {
      added?.add(el)
      if (isHolding()) [el, ...el.querySelectorAll('*')].filter(e => e.hasAttribute(SLIDE_NO_ATTR)).forEach(addHold)
    }
    schedule()
  })
  schedule()

  watchColorScheme(() => {
    if (!added) return // no pass yet: the first one sees the new scheme
    hold()
    undoAll()
    added = null
    schedule()
  })
}

/** After setupPrintMode (setup/main.ts): starts on the first export page */
export function setupPrintExport() {
  let started = false
  onPrintModeChange((on) => {
    if (on && !started) {
      started = true
      start()
    }
    if (!on) removePageHold()
  })
}
