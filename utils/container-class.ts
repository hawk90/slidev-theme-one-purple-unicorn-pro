import type { Ref } from 'vue'
import { watch } from 'vue'

/**
 * A class on the box that holds this piece of chrome and its slide, while it is
 * mounted: for the slide's room around it. Not on <html>: an export has every
 * slide in one document. (With `:has()` instead, Chrome restyled every visited
 * slide at each navigation.)
 */
export function useContainerClass(el: Ref<HTMLElement | undefined>, name: () => string) {
  watch([el, name], ([root, cls], _, onCleanup) => {
    const container = root?.parentElement
    if (!container) return
    container.classList.add(cls)
    onCleanup(() => container.classList.remove(cls))
  }, { flush: 'post' })
}
