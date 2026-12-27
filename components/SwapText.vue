<template>
  <!-- One word of a sentence that changes, on each click or on a timer; the
       words after it glide to make room. Exports show the last one -->
  <span ref="root" class="swap-text">
    <span :class="{ 'text-unseen': unseen }">{{ words[at] }}</span>
    <!-- the old word and the new one, only while they change places -->
    <span ref="overlay" class="text-pieces" aria-hidden="true" />
    <svg v-if="effect === 'morph'" class="text-pieces" width="0" height="0" aria-hidden="true"><filter :id="id"><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 12 -3" /></filter></svg>
  </span>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { useTextOverlay } from '../utils/animations'
import { useClickSteps } from '../utils/click-steps'
import { durationMs } from '../utils/number'
import { isStill, onSlideArrival } from '../utils/slide-motion'
import type { Move } from '../utils/swap-moves'
import { MOVES } from '../utils/swap-moves'
import { paintBehind } from '../utils/text-pieces'

const props = defineProps({
  /** The words in turn; the first is there from the start */
  words: { type: Array as () => string[], required: true },
  /** roll (up and out, the next from below) or morph (melts into the next) */
  effect: { type: String as () => 'roll' | 'morph', default: 'roll' },
  /** A time ("2s") to change by itself, instead of on clicks */
  every: { type: String, default: '' },
  /** With `every`: start over after the last word */
  loop: Boolean,
})

const root = ref<HTMLElement>()
const id = `swap-${useId()}`
const { overlay, unseen, play, isPlaying, rest, restWhenDone } = useTextOverlay()
const last = Math.max(0, props.words.length - 1)
const { taken, settled } = useClickSteps(props.every ? 0 : last)
const timed = ref(last)
const at = computed(() => props.every ? timed.value : taken.value)

let timer: ReturnType<typeof setInterval> | undefined
onSlideArrival(root, () => {
  clearInterval(timer)
  if (props.every) timed.value = 0
}, () => {
  if (!props.every || !last) return
  timer = setInterval(() => {
    if (timed.value < last) timed.value++
    else if (props.loop) timed.value = 0
    else clearInterval(timer)
  }, Math.max(300, durationMs(props.every, 2000)))
}, { leave: () => clearInterval(timer) })
onBeforeUnmount(() => clearInterval(timer))

watch(at, (now, before) => {
  const el = root.value
  const over = overlay.value
  if (!el || !over) return
  const from = isPlaying() ? el.offsetWidth : 0
  rest()
  if (!settled.value || isStill() || !el.offsetWidth) return
  const s = getComputedStyle(el)
  const { time, out, in: come } = MOVES[props.effect]
  const duration = durationMs(s.getPropertyValue('--motion-base'), 400) * time
  if (!duration) return
  const lay = (i: number, [frames, easing, start = 0]: Move) => {
    const word = document.createElement('span')
    word.textContent = props.words[i]
    word.className = 'swap-text-word'
    over.append(word)
    paintBehind(word, el, { x: 0, y: 0, w: 0, h: 0 }, el, el)
    play(word, frames, { duration: duration * (1 - start), delay: duration * start, easing, fill: 'both' })
    return word.offsetWidth
  }
  const widths = [lay(before, out), lay(now, come)]
  over.style.filter = props.effect === 'morph' ? `url(#${id})` : ''
  unseen.value = true
  play(el, [{ width: `${from || widths[0]}px` }, { width: `${widths[1]}px` }], { duration: duration * 0.7, easing: s.getPropertyValue('--motion-ease-move').trim() || 'ease-in-out' })
  restWhenDone()
}, { flush: 'post' })
</script>

<style scoped>
.swap-text {
  position: relative;
  display: inline-block;
  white-space: nowrap;
}
.swap-text :deep(.swap-text-word) { position: absolute; top: 0; left: 0; }
</style>
