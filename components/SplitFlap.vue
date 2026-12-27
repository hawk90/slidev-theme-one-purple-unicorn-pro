<template>
  <!-- A departure board: letters flip over to the text once the slide has
       arrived, and to the next one on each click. For short labels, times and
       numbers -->
  <span ref="root" class="split-flap" :class="{ 'split-flap-wide': wide }">
    <span v-for="(letter, i) in tiles" :key="i" class="split-flap-tile" :style="hidden ? { '--_letter': 'transparent' } : undefined">{{ letter }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useClickSteps } from '../utils/click-steps'
import { durationMs } from '../utils/number'
import { isStill, onSlideArrival } from '../utils/slide-motion'
import { otherGlyph } from '../utils/text-in'
import { letters } from '../utils/text-pieces'

const props = defineProps({
  /** A short label, or a list: the next one on each click */
  text: { type: [String, Number, Array] as unknown as () => string | number | (string | number)[], required: true },
  /** How many tiles (the longest text's length when left out) */
  length: { type: Number, default: 0 },
})

const texts = computed(() => [props.text].flat().map(t => letters(String(t).toUpperCase())))
const count = computed(() => Math.max(props.length, ...texts.value.map(t => t.length)))
const rows = computed(() => texts.value.map(t => [...t, ...Array<string>(count.value - t.length).fill(' ')]))
const { taken, settled } = useClickSteps(texts.value.length - 1)
const tiles = computed(() => rows.value[Math.max(0, Math.min(taken.value, rows.value.length - 1))] ?? [])
/** Hangul, kanji: letters as wide as they are tall */
const wide = computed(() => texts.value.flat().some(letter => /[\u1100-\u11FF\u3000-\u9FFF\uAC00-\uD7AF\uFF00-\uFF60]/.test(letter)))

const root = ref<HTMLElement>()
const hidden = ref(false)
const running = new Set<Animation>()
let turn = 0 // a later change overtakes the flips still going

function rest() {
  turn++
  running.forEach(a => a.cancel())
  running.clear()
  root.value?.querySelectorAll('.split-flap-half').forEach(half => half.remove())
}
onBeforeUnmount(rest)

const half = (letter: string, side: 'top' | 'bottom') => {
  const el = document.createElement('span')
  el.className = `split-flap-half split-flap-${side}`
  el.setAttribute('aria-hidden', 'true')
  el.textContent = letter
  return el
}

/** One tile from letter to letter: the upper half falls, the lower half lands */
async function flip(tile: Element, shown: string[], delay: number, ms: number) {
  const mine = turn
  const motion = (el: Element, frames: Keyframe[], easing: string) => {
    const a = el.animate(frames, { duration: ms / 2, easing, fill: 'both' })
    running.add(a)
    return a.finished.finally(() => running.delete(a))
  }
  let halves = [half(shown[0], 'top'), half(shown[0], 'bottom')]
  tile.append(...halves)
  const wait = tile.animate([], { duration: delay })
  running.add(wait)
  await wait.finished
  for (let i = 1; i < shown.length && mine === turn; i++) {
    const [top, bottom] = halves
    const nextTop = half(shown[i], 'top')
    const nextBottom = half(shown[i], 'bottom')
    top.before(nextTop) // behind the one that falls
    await motion(top, [{ transform: 'perspective(6em) rotateX(0)' }, { transform: 'perspective(6em) rotateX(-90deg)', filter: 'brightness(0.6)' }], 'ease-in')
    top.remove()
    tile.append(nextBottom)
    await motion(nextBottom, [{ transform: 'perspective(6em) rotateX(90deg)', filter: 'brightness(1.3)' }, { transform: 'perspective(6em) rotateX(0)' }], 'ease-out')
    bottom.remove()
    halves = [nextTop, nextBottom]
  }
  halves.forEach(el => el.remove())
}

function flipAll(from: string[]) {
  rest()
  const ms = root.value ? durationMs(getComputedStyle(root.value).getPropertyValue('--_flip'), 130) : 0
  if (!ms) return
  root.value?.querySelectorAll('.split-flap-tile').forEach((tile, i) => {
    const to = tiles.value[i]
    if (from[i] === to) return
    const between = [0, 1, 2].map(tick => otherGlyph(to.trim() ? to : from[i], i, tick)).filter(g => g !== null)
    flip(tile, [from[i], ...between, to], i * 45, ms).catch(() => {}) // (cancelled)
  })
}

onSlideArrival(root, () => {
  rest()
  hidden.value = true
}, () => {
  hidden.value = false
  flipAll(tiles.value.map(() => ' '))
})

watch(tiles, (_, before) => {
  if (settled.value && !isStill() && root.value?.offsetWidth) flipAll(before)
}, { flush: 'post' })
</script>

<style scoped>
/* A board is dark in light mode too.
   Variables: --flap-bg, --flap-color, --flap-gap, --flap-duration (one flip) */
.split-flap {
  --_bg: var(--flap-bg, var(--_root-bg-secondary, #2e323b));
  --_flip: var(--flap-duration, calc(var(--motion-base, 0.4s) / 3));
  display: inline-block;
  max-width: 100%;
  font-family: var(--font-mono);
  font-weight: 600;
  line-height: 1.5;
}

.split-flap-tile,
.split-flap-tile :deep(.split-flap-half) {
  border-radius: 0.14em;
  background: var(--_bg);
  color: var(--_letter, var(--flap-color, #f4f5f7));
  -webkit-text-fill-color: currentColor;
  text-align: center;
  white-space: pre;
}
.split-flap-tile {
  position: relative;
  display: inline-block;
  width: 0.95em;
  height: 1.5em;
  margin: 0 var(--flap-gap, 0.09em) var(--flap-gap, 0.09em) 0;
  vertical-align: top;
}
.split-flap-wide .split-flap-tile { width: 1.3em; }

.split-flap-tile :deep(.split-flap-half) {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
}
.split-flap-tile :deep(.split-flap-top) { clip-path: inset(0 0 50% 0); }
.split-flap-tile :deep(.split-flap-bottom) { clip-path: inset(50% 0 0 0); }

/* the slit between the halves */
.split-flap-tile::after {
  content: '';
  position: absolute;
  inset: calc(50% - 0.02em) 0 auto;
  z-index: 1;
  height: max(1px, 0.04em);
  background: rgba(0, 0, 0, 0.45);
}
</style>
