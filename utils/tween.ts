// Values that move to new ones, frame by frame, where CSS can't: SVG points
// and paths, dash patterns. On the theme's timing, and at once in exports and
// with reduced motion.

import type { Ref } from 'vue'
import { onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { easingOf } from './chart.ts'
import { between, durationMs } from './number.ts'
import { isStill } from './slide-motion.ts'

/** Calls `step(progress)` each frame for `ms`, eased, the last time with 1. Returns a stop. */
export function animate(ms: number, ease: (t: number) => number, step: (p: number) => void): () => void {
  let start: number | undefined
  let frame = requestAnimationFrame(function tick(now) {
    start ??= now
    const t = Math.min(1, (now - start) / ms)
    if (t < 1) frame = requestAnimationFrame(tick)
    step(t < 1 ? ease(t) : 1)
  })
  return () => cancelAnimationFrame(frame)
}

/**
 * `target()` as a list of numbers that glides to each new one, from where it
 * is (a change half-way carries on from there). A list of another length, and
 * a change while `el` isn't on screen, are taken at once. `progress` goes
 * 0 → 1 with each move.
 */
export function useTween(el: Ref<HTMLElement | null | undefined>, target: () => number[]) {
  const values = shallowRef(target())
  const progress = ref(1)
  let stop = () => {}
  watch(target, (to, before) => {
    if (to.length === before.length && to.every((v, i) => Object.is(v, before[i]))) return
    stop()
    const from = values.value
    if (from.length !== to.length || !el.value?.getClientRects().length || isStill()) {
      values.value = to
      progress.value = 1
      return
    }
    const cs = getComputedStyle(el.value)
    progress.value = 0
    stop = animate(durationMs(cs.getPropertyValue('--motion-base'), 400), easingOf(cs.getPropertyValue('--motion-ease-move') || 'ease-in-out'), (p) => {
      values.value = between(from, to, p)
      progress.value = p
    })
  })
  onBeforeUnmount(() => stop())
  return { values, progress }
}
