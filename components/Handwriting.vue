<template>
  <!-- A word or a short note written by hand, stroke by stroke in the order
       they are written, once the slide has arrived. What it has no strokes for
       (kanji, emoji) comes in as type -->
  <span ref="root" class="handwriting">
    <span class="sr-only handwriting-text">{{ text }}</span>
    <template v-for="(word, i) in words" :key="i">
      <svg class="handwriting-word" :viewBox="`-4 -10 ${word.width + 4} 125`" :style="{ width: `${(word.width + 4) / 100}em` }" aria-hidden="true">
        <g v-for="(letter, k) in word.letters" :key="k" :transform="`translate(${letter.x} 0)`">
          <path v-for="(stroke, n) in letter.strokes" :key="n" :d="stroke" pathLength="1" />
          <text v-if="letter.typed" y="82">{{ letter.typed }}</text>
        </g>
      </svg>{{ ' ' }}
    </template>
  </span>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { writeWords } from '../utils/handwriting'
import { durationMs } from '../utils/number'
import { onSlideArrival } from '../utils/slide-motion'

const props = defineProps({
  text: { type: String, required: true },
  /** For all of it ("2s"); by its length when left out */
  duration: { type: String, default: '' },
  delay: { type: String, default: '0s' },
})

const words = computed(() => writeWords(props.text))
const root = ref<HTMLElement>()
let running: Animation[] = []
const rest = () => {
  running.forEach(a => a.cancel())
  running = []
}
onBeforeUnmount(rest)

/** Unseen at first (a round cap shows on a line of no length), then drawn */
const DRAWN = { strokeDasharray: '1 2' }
const FRAMES = [
  { ...DRAWN, strokeDashoffset: 1, strokeOpacity: 0 },
  { ...DRAWN, strokeOpacity: 1, offset: 0.02 },
  { ...DRAWN, strokeDashoffset: 0, strokeOpacity: 1 },
]
const LIFT = 14 // the pen in the air between two strokes, as long as this much line

onSlideArrival(root, () => {
  rest()
  root.value?.querySelectorAll('path, text').forEach(el => running.push(el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'both' })))
}, () => {
  rest()
  const strokes = [...root.value?.querySelectorAll<SVGPathElement | SVGTextElement>('path, text') ?? []]
  const lengths = strokes.map(el => 'getTotalLength' in el ? Math.max(8, el.getTotalLength()) : 60)
  const all = lengths.reduce((sum, length) => sum + length + LIFT, 0)
  // a letter takes about a quarter of a second, a long note less
  const total = durationMs(props.duration, Math.min(5000, all * 1.5))
  let at = durationMs(props.delay, 0)
  if (!total) return
  strokes.forEach((el, i) => {
    const duration = lengths[i] / all * total
    const frames = el.matches('path') ? FRAMES : [{ opacity: 0 }, { opacity: 1 }]
    running.push(el.animate(frames, { delay: at, duration, easing: 'ease-in-out', fill: 'backwards' }))
    at += duration + LIFT / all * total
  })
})
</script>

<style scoped>
/* Variables: --handwriting-color, --handwriting-width (of the pen, 1 = 7% of the size) */
.handwriting {
  --_ink: var(--handwriting-color, var(--primary-400));
  position: relative;
}
/* (an export of a gradient title draws its transparent text again) */
.handwriting-text { -webkit-text-fill-color: currentColor; }
.handwriting-word {
  display: inline-block;
  max-width: 100%;
  height: auto;
  aspect-ratio: auto;
  vertical-align: -0.32em;
  overflow: visible;
}
.handwriting-word path {
  fill: none;
  stroke: var(--_ink);
  stroke-width: calc(7px * var(--handwriting-width, 1));
  stroke-linecap: round;
  stroke-linejoin: round;
}
.handwriting-word text {
  font-size: 90px;
  fill: var(--_ink);
  -webkit-text-fill-color: initial;
}
</style>
