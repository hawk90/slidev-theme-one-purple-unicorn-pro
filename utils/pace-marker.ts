// The pace marker (`paceBar: true`): the time used of the deck's `duration`
// (Slidev's, 30min by default), once the presenter view's timer runs; green on
// pace, yellow behind, red late (utils/pace.ts).

import type { Ref } from 'vue'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { configs, sharedState } from '@slidev/client'
import { durationSeconds, pace, timerElapsed } from './pace'

export function usePaceMarker(el: Ref<HTMLElement | undefined>, enabled: () => boolean, progress: () => number) {
  const duration = durationSeconds(configs.duration)
  const now = ref(Date.now())
  let tick: ReturnType<typeof setInterval> | undefined
  onMounted(() => { if (enabled()) tick = setInterval(() => { now.value = Date.now() }, 1000) })
  onUnmounted(() => clearInterval(tick))

  // One linear animation across the bar over the whole duration, set to the
  // time used and paused with the timer, so it never waits for the 1s tick
  // (which only updates its color)
  let glide: Animation | undefined
  watch(() => [el.value, sharedState.timer?.status, sharedState.timer?.startedAt, sharedState.timer?.pausedAt], () => {
    glide?.cancel()
    glide = undefined
    if (!el.value || !duration) return
    glide = el.value.animate([{ translate: '0 0' }, { translate: '100cqw 0' }], { duration: duration * 1000, easing: 'linear', fill: 'forwards' })
    glide.currentTime = timerElapsed(sharedState.timer, Date.now())
    if (sharedState.timer?.status === 'paused') glide.pause()
  }, { flush: 'post' })

  return computed(() => {
    const elapsed = enabled() && duration ? timerElapsed(sharedState.timer, now.value) : 0
    return elapsed && duration ? pace(elapsed, duration, progress()) : null
  })
}
