import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import type { Ref } from 'vue'

/** Runs `run` when one of the elements changes size, and as it is first shown:
 *  a slide is mounted before that, without sizes to measure */
export function onResize(els: () => Iterable<Element | null | undefined>, run: () => void) {
  const observer = new ResizeObserver(run)
  onMounted(() => { for (const el of els()) if (el) observer.observe(el) })
  onBeforeUnmount(() => observer.disconnect())
}

/** An element's own size in CSS pixels, followed as it changes; 0 × 0 until it
 *  is shown. What a column's width can't tell CSS: how many columns fit, how
 *  large a drawing's text has to be */
export function useElementSize(el: Ref<Element | null | undefined>) {
  const size = shallowRef({ width: 0, height: 0 })
  const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
    if (width) size.value = { width, height }
  })
  onMounted(() => { if (el.value) observer.observe(el.value) })
  onBeforeUnmount(() => observer.disconnect())
  return size
}

const SLIDE = 920 // about the width of a slide's content

/** `columns` of a wall, or as many as leave each at least `least` pixels (less
 *  where so many were asked for that even a whole slide gives them less) */
export function useColumns(el: Ref<HTMLElement | undefined>, columns: () => number, least: number) {
  const size = useElementSize(el)
  return computed(() => {
    const { width } = size.value
    if (!width || !el.value) return columns()
    const gap = Number.parseFloat(getComputedStyle(el.value).columnGap) || 0
    const min = Math.min(least, 0.8 * SLIDE / columns() - gap)
    return Math.max(1, Math.min(columns(), Math.floor((width + gap) / (min + gap))))
  })
}
