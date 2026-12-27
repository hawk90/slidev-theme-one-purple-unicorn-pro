// .stagger (styles/animations.css) stops at the next click: it gets
// `stagger-done`, and its items not in yet show at once. Not one that this
// click has just shown (in a v-click or a tab). Leaving the slide clears it,
// so the stagger plays again on the next visit.

import type { Ref } from 'vue'
import { watch } from 'vue'
import { NOT_SHOWN, SLIDESHOW_ID, slideSelector } from './slidev-dom'

const STAGGER_DONE = 'stagger-done'

export function watchStaggerClicks(currentPage: Ref<number>, clicks: Ref<number>): () => void {
  const slideshow = document.getElementById(SLIDESHOW_ID)
  if (!slideshow) return () => {}
  const stopPage = watch(currentPage, () => {
    for (const el of slideshow.querySelectorAll(`.${STAGGER_DONE}`)) el.classList.remove(STAGGER_DONE)
  })
  // sync: the slide still looks as before this click
  const stopClicks = watch(clicks, (n) => {
    if (n <= 0) return
    for (const el of slideshow.querySelectorAll(`:scope > ${slideSelector(currentPage.value)} .stagger`)) {
      if (!el.closest(NOT_SHOWN)) el.classList.add(STAGGER_DONE)
    }
  }, { flush: 'sync' })
  return () => { stopPage(); stopClicks() }
}
