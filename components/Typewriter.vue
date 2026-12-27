<template>
  <!-- Text typed out with a cursor once the slide has arrived. Every phrase
       takes its room from the start, so nothing around it moves; exports and
       reduced motion show the last one -->
  <span ref="root" class="typewriter" :aria-busy="busy">
    <span v-for="(phrase, i) in phrases" :key="i" class="typewriter-phrase" :class="{ 'typewriter-shown': i === at }">
      <template v-if="i === at">{{ now.typed }}<span v-if="cursor" class="typewriter-cursor" :class="{ 'typewriter-typing': typing }" /><span class="typewriter-rest">{{ now.rest }}</span></template>
      <template v-else>{{ phrase }}</template>
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { durationMs } from '../utils/number'
import { onSlideArrival } from '../utils/slide-motion'
import type { Typed } from '../utils/typing'
import { deletingStates, typingStates } from '../utils/typing'

const props = defineProps({
  /** What is typed, or several phrases in turn: each is taken back for the next */
  text: { type: [String, Array] as unknown as () => string | string[], required: true },
  /** Between two keys ("60ms"); a Hangul syllable takes two to five */
  speed: { type: String, default: '60ms' },
  /** How long a phrase stays before the next */
  hold: { type: String, default: '1.6s' },
  /** Before the first key */
  delay: { type: String, default: '0.3s' },
  /** Start over after the last phrase */
  loop: Boolean,
  cursor: { type: Boolean, default: true },
})

const phrases = computed(() => [props.text].flat().map(String))
const whole = (i: number): Typed => ({ typed: phrases.value[i] ?? '', rest: '' })

const root = ref<HTMLElement>()
const place = ref<number | null>(null) // null: at rest, on the last phrase
const state = ref<Typed>({ typed: '', rest: '' })
const typing = ref(false)
const busy = ref(false) // until the last phrase is there
const at = computed(() => Math.min(place.value ?? Infinity, phrases.value.length - 1))
const now = computed(() => place.value === null ? whole(at.value) : state.value)

let timer: ReturnType<typeof setTimeout> | undefined
const wait = (ms: number, then: () => void) => { timer = setTimeout(then, ms) }

function run(states: Typed[], ms: number, then: () => void) {
  typing.value = true
  const next = (i: number) => {
    if (i === states.length) {
      typing.value = false
      return then()
    }
    state.value = states[i]
    wait(ms, () => next(i + 1))
  }
  next(0)
}

function type(i: number) {
  place.value = i
  const key = Math.max(10, durationMs(props.speed, 60))
  run(typingStates(phrases.value[i]), key, () => {
    const last = i === phrases.value.length - 1
    if (last) busy.value = false
    if (last && !props.loop) return
    wait(durationMs(props.hold, 1600), () => run(deletingStates(phrases.value[i]), key / 2, () => type(last ? 0 : i + 1)))
  })
}

onSlideArrival(root, () => {
  clearTimeout(timer)
  if (!phrases.value.length) return
  place.value = 0
  busy.value = true
  typing.value = false
  state.value = { typed: '', rest: phrases.value[0] }
}, () => {
  if (phrases.value.length) wait(durationMs(props.delay, 300), () => type(0))
}, { leave: () => clearTimeout(timer) })
onBeforeUnmount(() => clearTimeout(timer))
</script>

<style scoped>
/* The phrases lie on one another: as wide and tall as the largest */
.typewriter {
  display: inline-grid;
  grid-template-columns: minmax(0, auto);
  vertical-align: top;
  max-width: 100%;
}
.typewriter-phrase {
  grid-area: 1 / 1;
  visibility: hidden;
}
.typewriter-shown { visibility: visible; }
.typewriter-rest { visibility: hidden; }

/* Out of the flow: a box between two letters would be a place to wrap */
.typewriter-cursor {
  position: absolute;
  width: max(2px, 0.06em);
  height: 1.05em;
  margin: 0.15em 0 0 0.06em;
  background: var(--cursor-color, var(--primary-400));
  animation: typewriter-blink var(--cursor-duration, 1s) step-end infinite;
}
.typewriter-typing { animation: none; }

@keyframes typewriter-blink {
  50% { opacity: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .typewriter-cursor { animation: none; }
}
.print-mode .typewriter-cursor { display: none; }
</style>
