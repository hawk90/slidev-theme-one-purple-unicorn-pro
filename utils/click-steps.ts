// Steps that count in the slide's clicks, as <v-clicks> does: a component
// claims its clicks after the ones before it and shows what `taken` says.

import { computed, onMounted, onUnmounted, shallowRef } from 'vue'
import { useNav, useSlideContext } from '@slidev/client'

let nextId = 0

function slideContext() {
  try { return useSlideContext() }
  catch { return undefined }
}

/**
 * `count`: how many clicks; a function is asked once mounted.
 * `taken`: the steps clicked so far, 0 … count; all of them where there are no
 * clicks to follow (outside a slide). `active`: whether clicks drive it.
 * `goTo(n)` moves the slide's clicks to where n steps are taken.
 */
export function useClickSteps(count: number | (() => number)) {
  const ctx = slideContext()
  const nav = useNav()
  const total = shallowRef(typeof count === 'number' ? Math.max(0, count) : 0)
  const start = shallowRef(Number.POSITIVE_INFINITY)

  // Not in setup: v-click claims when mounted, so a component that did it
  // earlier came before every v-click on the slide, also the ones above it
  let release = () => {}
  onMounted(() => {
    if (typeof count === 'function') total.value = Math.max(0, count())
    const clicks = ctx?.$clicksContext
    const info = total.value ? clicks?.calculateSince('+1', total.value) : null
    if (!clicks || !info) return
    const id = `click-steps-${nextId++}`
    clicks.register(id, info)
    release = () => clicks.unregister(id)
    start.value = info.start
  })
  onUnmounted(() => release())

  const active = computed(() => !!ctx && total.value > 0)
  const taken = computed(() => active.value
    ? Math.max(0, Math.min(total.value, ctx!.$clicksContext.current - start.value + 1))
    : total.value)

  function goTo(n: number) {
    if (active.value) nav.go(ctx!.$page.value, start.value + n - 1)
  }
  return { taken, active, goTo }
}
