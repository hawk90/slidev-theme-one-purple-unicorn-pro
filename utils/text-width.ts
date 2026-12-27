import { onBeforeUnmount, onMounted, shallowRef } from 'vue'
import type { Ref } from 'vue'
import { textWidth } from './chart'

/**
 * How wide a text is in the font `el` has, for SVG text, which neither wraps
 * nor ends in "…" by itself. About right until it is mounted; what is computed
 * with it follows when a web font arrives.
 *
 * The text needs `text-rendering: geometricPrecision`: some systems (Linux)
 * otherwise round each letter to whole pixels at the size it is shown.
 */
export function useTextWidth(el: Ref<Element | undefined>) {
  const widthOf = shallowRef(textWidth)
  const measure = () => {
    const context = document.createElement('canvas').getContext('2d')
    if (!el.value || !context) return
    const { fontFamily, fontWeight } = getComputedStyle(el.value)
    widthOf.value = (text, size) => {
      context.textRendering = 'geometricPrecision'
      context.font = `${fontWeight} ${size}px ${fontFamily}`
      return context.measureText(text).width
    }
  }
  onMounted(() => {
    measure()
    document.fonts.addEventListener('loadingdone', measure)
  })
  onBeforeUnmount(() => document.fonts.removeEventListener('loadingdone', measure))
  return widthOf
}
