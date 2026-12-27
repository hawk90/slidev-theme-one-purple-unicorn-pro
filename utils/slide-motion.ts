// When a component's own motion plays (#57 A): each time its slide is shown,
// once the slide transition is over (utils/slide-arrival.ts) and, in a v-click
// or a tab, once that shows; so it is seen from the start, again on every
// revisit. In exports and with reduced motion
// it never plays: the component stays at its final state.
// (CSS entrances do the same with classes: .slide-arriving in animations.css.)

import type { Ref } from 'vue'
import { onMounted, onScopeDispose, ref } from 'vue'
import { onSlideEnter, onSlideLeave, useSlideContext } from '@slidev/client'
import { isPrintMode } from './print-mode'
import { NOT_SHOWN, PAGE_CLASS } from './slidev-dom'

/** Nothing moves: an export, or reduced motion */
export const isStill = () => isPrintMode() || window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Whether this is a copy in an overview, or the presenter's next slide: it never arrives */
export function isPreview(): boolean {
  try { return ['overview', 'previewNext'].includes(useSlideContext().$renderContext.value) }
  catch { return false } // outside a slide
}

/** Each time the slide around this component is shown, and left; outside a
 *  slide (a global layer) it is shown as it mounts. Slidev mounts slides ahead,
 *  so what starts on mount starts unseen */
export function onSlideShown(enter: () => void, leave = () => {}) {
  try {
    onSlideEnter(enter)
    onSlideLeave(leave)
  }
  catch {
    onMounted(enter)
  }
}

/** Runs `then` once nothing around `el` hides it; returns how to give up */
function whenShown(el: Element, then: () => void): () => void {
  const hider = el.closest(NOT_SHOWN)
  if (!hider) {
    then()
    return () => {}
  }
  let giveUp = () => observer.disconnect()
  const observer = new MutationObserver(() => {
    if (hider.matches(NOT_SHOWN)) return
    observer.disconnect()
    giveUp = whenShown(el, then) // one inside another
  })
  observer.observe(hider, { attributes: true, attributeFilter: ['class'] })
  return () => giveUp()
}

/**
 * `reset()` puts the motion at its start when the slide is entered, `play()`
 * runs it when the slide has arrived and it shows. Outside a slide it plays on mount.
 * `leave()`: the slide is left, so what goes on by itself has to stop.
 * `fonts`: it measures letters, so it plays once their fonts are there.
 */
export function onSlideArrival(el: Ref<HTMLElement | null | undefined>, reset: () => void, play: () => void, { leave = () => {}, fonts = false } = {}) {
  let giveUp = () => {}
  let visit = 0 // what waits for something stops waiting when the slide is left
  const away = () => {
    visit++
    giveUp()
  }
  onScopeDispose(away)
  const arrived = async () => {
    const mine = visit
    if (fonts) await document.fonts.ready
    if (mine === visit && el.value) giveUp = whenShown(el.value, play)
  }
  const enter = () => {
    away()
    if (isStill()) return
    reset()
    const mine = visit
    // The transition classes come with the same navigation: look a frame later
    requestAnimationFrame(() => {
      if (mine !== visit) return
      const page = el.value?.closest(`.${PAGE_CLASS}`)
      if (!page?.classList.contains('slide-arriving')) return arrived()
      page.addEventListener('slide-arrived', arrived, { once: true })
      giveUp = () => page.removeEventListener('slide-arrived', arrived)
    })
  }
  onSlideShown(enter, () => {
    away()
    leave()
  })
}

/**
 * True while a component waits at the start of its entrance, false from the
 * frame it plays: a class with the start state and no transition does the rest.
 */
export function useGrowing(el: Ref<HTMLElement | null | undefined>, beforeReset = () => {}) {
  const growing = ref(false)
  onSlideArrival(el, () => {
    if (!growing.value) beforeReset()
    growing.value = true
  }, () => requestAnimationFrame(() => { growing.value = false }))
  return growing
}
