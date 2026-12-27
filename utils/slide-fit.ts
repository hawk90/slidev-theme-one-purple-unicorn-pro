// When a shown slide is measured (utils/autofit.ts does the measuring): `fit`
// shrinks it, and in dev a slide without `fit` that overflows is pointed out.
// Exports: print-export.ts fits the pages that have a .fit-marker.

import type { Ref } from 'vue'
import { useDarkMode } from '@slidev/client'
import { nextTick, onMounted, watch } from 'vue'
import { fitSlide, slideOverflows } from './autofit'
import { LAYOUT_CLASS, LOADING_CLASS, SLIDE_NO_ATTR, SLIDESHOW_ID, slideSelector } from './slidev-dom'

interface Nav { currentPage: Ref<number>, isPrintMode: Ref<boolean> }

const wait = (ms: number) => new Promise(r => setTimeout(r, ms))

/** The slide's layout; null while Slidev still shows "Loading slide…" */
function layoutOf(page: number) {
  const root = document.querySelector<HTMLElement>(`#${SLIDESHOW_ID} > ${slideSelector(page)} .${LAYOUT_CLASS}`)
  return root?.closest(`[${SLIDE_NO_ATTR}]`)?.querySelector(`.${LOADING_CLASS}`) ? null : root
}

export function useSlideFit({ currentPage, isPrintMode }: Nav, on: Ref<boolean>, reserve: Ref<number>) {
  const { isDark } = useDarkMode()
  async function run() {
    if (!on.value || isPrintMode.value) return
    const page = currentPage.value
    await nextTick()
    await document.fonts?.ready
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
    // a slide compiled on its first visit takes a moment (up to 6 s)
    for (let i = 0; i < 30 && page === currentPage.value && !layoutOf(page); i++) await wait(200)
    const root = layoutOf(page)
    if (!root || page !== currentPage.value) return
    const fit = () => fitSlide(root, `slide ${page}`, reserve.value)
    fit()
    for (const img of root.querySelectorAll('img'))
      if (!img.complete) img.addEventListener('load', fit, { once: true })
  }
  watch([currentPage, on, isDark], run) // light and dark differ in borders and padding
  onMounted(run)
}

export function useOverflowWarning({ currentPage, isPrintMode }: Nav, fitOn: Ref<boolean>) {
  const warned = new Set<number>()
  async function check() {
    if (!import.meta.env.DEV || isPrintMode.value || fitOn.value) return
    const page = currentPage.value
    await wait(900) // past the transition and the fonts
    const root = layoutOf(page)
    if (!root || root.classList.contains('slide-bare') || page !== currentPage.value) return
    const over = slideOverflows(root)
    root.toggleAttribute('data-overflow-warning', over)
    if (over && !warned.has(page)) {
      warned.add(page)
      console.warn(`[theme] slide ${page} overflows its bottom: split it, or \`fit: true\``)
    }
  }
  watch(currentPage, check)
  onMounted(check)
}
