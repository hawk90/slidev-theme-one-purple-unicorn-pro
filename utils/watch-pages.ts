// Runs something on each slide's page in the presentation, and again on a page
// whose DOM changed: only that one. All visited slides stay in the DOM, so
// going over every page at each change dropped frames in long decks.

import { PAGE_CLASS, SLIDESHOW_ID } from './slidev-dom.ts' // .ts: node --test loads this file directly

const PAGES = `#${SLIDESHOW_ID} > .${PAGE_CLASS}`

export function watchPages(run: (page: HTMLElement) => void): () => void {
  const changed = new Set<HTMLElement>(document.querySelectorAll<HTMLElement>(PAGES))
  let frame = 0
  const flush = () => {
    frame = 0
    const pages = [...changed]
    changed.clear()
    for (const page of pages) if (page.isConnected) run(page)
  }
  if (changed.size) frame = requestAnimationFrame(flush)

  // The body, not #slideshow: that one can be replaced (loading on another
  // slide than the first)
  const observer = new MutationObserver((mutations) => {
    for (const { target, addedNodes } of mutations) {
      const page = (target as Element).closest<HTMLElement>(PAGES)
      if (page) { changed.add(page); continue }
      for (const n of addedNodes) {
        if (!(n instanceof HTMLElement)) continue
        if (n.matches(PAGES)) changed.add(n)
        else n.querySelectorAll<HTMLElement>(PAGES).forEach(p => changed.add(p))
      }
    }
    if (changed.size && !frame) frame = requestAnimationFrame(flush)
  })
  observer.observe(document.body, { childList: true, subtree: true })
  return () => { observer.disconnect(); cancelAnimationFrame(frame) }
}
