// Accessibility helpers (global-bottom.vue, custom-nav-controls.vue,
// setup/shortcuts.ts): the high-contrast switch (styles/a11y.css) and the
// text announced to screen readers when the slide changes.

import type { ComputedRef, Ref } from 'vue'
import { nextTick, ref, watch } from 'vue'
import type { SlideRoute } from '@slidev/types'
import { plainTitle } from './plain-title.ts'
import { SLIDE_NO_ATTR, SLIDESHOW_ID, slideSelector } from './slidev-dom.ts'

/** High contrast on or off; `highContrast: true` in the headmatter starts it on */
export const highContrast = ref(false)
export const toggleHighContrast = () => { highContrast.value = !highContrast.value }

if (typeof document !== 'undefined')
  watch(highContrast, on => document.documentElement.classList.toggle('high-contrast', on), { immediate: true })

/** "Slide 3 of 20: Title" (the title only when there is one) */
export function slideAnnouncement(no: number, total: number, title?: string): string {
  const clean = plainTitle(title)
  return `Slide ${no} of ${total}${clean ? `: ${clean}` : ''}`
}

/** The text to announce on each slide change; keyboard focus left inside a
 *  slide that is gone moves to the new one */
export function useSlideAnnouncement(nav: { currentPage: Ref<number>, total: Ref<number>, currentSlideRoute: ComputedRef<SlideRoute> }) {
  const announcement = ref('')
  watch(nav.currentPage, async (no) => {
    announcement.value = slideAnnouncement(no, nav.total.value, nav.currentSlideRoute.value?.meta?.slide?.title)
    await nextTick()
    const left = document.activeElement?.closest<HTMLElement>(`[${SLIDE_NO_ATTR}]`)
    if (!left || Number(left.getAttribute(SLIDE_NO_ATTR)) === no) return
    const page = document.querySelector<HTMLElement>(`#${SLIDESHOW_ID} > ${slideSelector(no)}`)
    if (page) { page.tabIndex = -1; page.focus({ preventScroll: true }) }
  })
  return announcement
}
