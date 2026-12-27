// When a component's own motion plays (#57 A): each time its slide is shown,
// once the slide transition is over (utils/slide-arrival.ts) and, in a v-click
// or a tab, once that shows; so it is seen from the start, again on every
// revisit. In exports and with reduced motion
// it never plays: the component stays at its final state.
// (CSS entrances do the same with classes: .slide-arriving in animations.css.)

import type { Ref } from 'vue'
import { onMounted, onScopeDispose, ref } from 'vue'
import { onSlideEnter } from '@slidev/client'
import { isPrintMode } from './print-mode'
import { NOT_SHOWN, PAGE_CLASS } from './slidev-dom'

/** Nothing moves: an export, or reduced motion */
export const isStill = () => isPrintMode() || window.matchMedia('(prefers-reduced-motion: reduce)').matches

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
 */
export function onSlideArrival(el: Ref<HTMLElement | null | undefined>, reset: () => void, play: () => void) {
  let giveUp = () => {}
  onScopeDispose(() => giveUp())
  const arrived = () => {
    giveUp()
    if (el.value) giveUp = whenShown(el.value, play)
  }
  const enter = () => {
    giveUp()
    if (isStill()) return
    reset()
    // The transition classes come with the same navigation: look a frame later
    requestAnimationFrame(() => {
      const page = el.value?.closest(`.${PAGE_CLASS}`)
      if (page?.classList.contains('slide-arriving')) page.addEventListener('slide-arrived', arrived, { once: true })
      else arrived()
    })
  }
  try {
    onSlideEnter(enter)
  }
  catch {
    onMounted(enter)
  }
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
