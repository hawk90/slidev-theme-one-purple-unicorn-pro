// When a shown slide is measured (utils/autofit.ts does the measuring): `fit`
// shrinks it, and in dev a slide without `fit` that overflows is pointed out.
// Its previews (slide-bottom.vue) are fitted as they come into view.
// Exports: print-export.ts fits the pages that have a .fit-marker.

import type { Ref } from 'vue'
import { useDarkMode } from '@slidev/client'
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { fitSlide, slideOverflows } from './autofit'
import { onLateStyles } from './late-styles'
import { LAYOUT_CLASS, LOADING_CLASS, SLIDE_NO_ATTR, SLIDESHOW_ID, slideSelector } from './slidev-dom'

interface Nav { currentPage: Ref<number>, isPrintMode: Ref<boolean> }

const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
const frame = () => new Promise(requestAnimationFrame)

/** A slide page's layout; null while Slidev still shows "Loading slide…" */
const layoutIn = (page?: Element | null) =>
  (page?.querySelector(`.${LOADING_CLASS}`) ? null : page?.querySelector<HTMLElement>(`.${LAYOUT_CLASS}`)) ?? null

const layoutOf = (page: number) => layoutIn(document.querySelector(`#${SLIDESHOW_ID} > ${slideSelector(page)}`))

/** Fit the layout `find` gives, once it is there and laid out, and again as
 *  its pictures load; not when `wanted` turns false meanwhile */
async function fitWhenReady(find: () => HTMLElement | null, wanted: () => boolean, label: string, reserve: () => number) {
  await nextTick()
  await document.fonts?.ready
  // a slide compiled on its first visit takes a moment; it is looked
  // for each frame, or it would be seen running over first
  while (wanted() && !find()) await frame()
  await frame() // what measures itself (a chart) has done so
  await frame()
  const root = find()
  if (!root || !wanted()) return
  const fit = () => fitSlide(root, label, reserve())
  fit()
  for (const img of root.querySelectorAll('img'))
    if (!img.complete) img.addEventListener('load', fit, { once: true })
}

export function useSlideFit({ currentPage, isPrintMode }: Nav, on: Ref<boolean>, reserve: Ref<number>) {
  const { isDark } = useDarkMode()
  function run() {
    if (!on.value || isPrintMode.value) return
    const page = currentPage.value
    fitWhenReady(() => layoutOf(page), () => page === currentPage.value, `slide ${page}`, () => reserve.value)
  }
  watch([currentPage, on, isDark], run) // light and dark differ in borders and padding
  onMounted(run)
  onBeforeUnmount(onLateStyles(run))
}

/** A preview: `marker` sits next to its layout. Measured when it comes into
 *  view: an overview has every slide of the deck at once */
export function usePreviewFit(marker: Readonly<Ref<HTMLElement | null>>, label: string, reserve: number) {
  const { isDark } = useDarkMode()
  const isSeen = ref(false)
  const page = () => marker.value?.closest(`[${SLIDE_NO_ATTR}]`)
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some(e => e.isIntersecting)) return
    observer.disconnect()
    isSeen.value = true
  })
  watch([isSeen, isDark], () => {
    if (isSeen.value) fitWhenReady(() => layoutIn(page()), () => !!marker.value, label, () => reserve)
  })
  onMounted(() => { const el = page(); if (el) observer.observe(el) })
  onBeforeUnmount(() => observer.disconnect())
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
