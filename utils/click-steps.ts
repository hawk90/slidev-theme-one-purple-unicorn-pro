// Steps that count in the slide's clicks, as <v-clicks> does: a component
// claims its clicks after the ones before it and shows what `taken` says.

import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef } from 'vue'
import { useNav, useSlideContext } from '@slidev/client'

let nextId = 0

function useClaims() {
  let ctx: ReturnType<typeof useSlideContext> | undefined
  try { ctx = useSlideContext() }
  catch {} // outside a slide: no clicks to follow
  const nav = useNav()
  const ids: string[] = []
  onUnmounted(() => ids.forEach(id => ctx?.$clicksContext.unregister(id)))
  return {
    inSlide: !!ctx,
    current: () => ctx?.$clicksContext.current ?? 0,
    go: (click: number) => { if (ctx) nav.go(ctx.$page.value, click) },
    /** Takes the next `count` clicks; returns the first. Call it as things mount:
     *  v-click claims then, so earlier would be before the v-clicks above. */
    claim(count: number) {
      const info = ctx?.$clicksContext.calculateSince('+1', count)
      if (!ctx || !info) return Number.POSITIVE_INFINITY
      if (count > 0) {
        ids.push(`click-steps-${nextId++}`)
        ctx.$clicksContext.register(ids.at(-1)!, info)
      }
      return info.start
    },
  }
}

/** False until the first state is on the page: what a slide opens with, at any
 *  click, shows at once instead of moving there. */
function useSettled() {
  const settled = ref(false)
  onMounted(() => nextTick(() => { settled.value = true }))
  return settled
}

/**
 * `count`: how many clicks; a function is asked once mounted.
 * `taken`: the steps clicked so far, 0 … count; all of them where there are no
 * clicks to follow (outside a slide). `active`: whether clicks drive it.
 * `goTo(n)` moves the slide's clicks to where n steps are taken.
 */
export function useClickSteps(count: number | (() => number)) {
  const { inSlide, current, go, claim } = useClaims()
  const total = shallowRef(typeof count === 'number' ? Math.max(0, count) : 0)
  const start = shallowRef(Number.POSITIVE_INFINITY)
  onMounted(() => {
    if (typeof count === 'function') total.value = Math.max(0, count())
    if (total.value) start.value = claim(total.value)
  })
  const active = computed(() => inSlide && total.value > 0)
  const taken = computed(() => active.value
    ? Math.max(0, Math.min(total.value, current() - start.value + 1))
    : total.value)
  const goTo = (n: number) => { if (active.value) go(start.value + n - 1) }
  return { taken, active, goTo, settled: useSettled() }
}

/** A list shown one item at a time, the next on each click. `item`: the one now */
export function useClickList<T>(items: () => T[]) {
  const { taken, settled } = useClickSteps(items().length - 1)
  const item = computed<T | undefined>(() => items()[Math.min(taken.value, items().length - 1)])
  return { item, settled }
}

/**
 * Parts shown one at a time, each with its own v-clicks inside: call
 * `mark(i)` as part i mounts, before its content, and the click that opens it
 * comes after those of the part before. `part`: the one shown.
 */
export function useClickParts() {
  const { inSlide, current, go, claim } = useClaims()
  const starts = shallowRef<number[]>([])
  const mark = (i: number) => {
    // the first part is there from the start: it takes no click
    const start = i ? claim(1) : claim(0) - 1
    starts.value = Object.assign([...starts.value], { [i]: start })
  }
  const part = computed(() => Math.max(0, starts.value.findLastIndex(start => current() >= start)))
  return { part, mark, inSlide, goTo: (i: number) => go(starts.value[i]), settled: useSettled() }
}
