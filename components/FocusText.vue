<template>
  <!-- One phrase of a sentence at a time: each click dims the rest. Before the
       first click, and in an export without clicks, all of it is plain -->
  <component :is="tag" class="focus-text" :class="{ 'focus-text-settled': settled }">
    <span v-for="part in parts" :key="part.start" :class="{ 'focus-text-dim': !lit(part) }">{{ part.text }}</span>
  </component>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useClickSteps } from '../utils/click-steps'
import type { Part } from '../utils/phrases'
import { partsOf, placesOf, wordsOf } from '../utils/phrases'

const props = defineProps({
  text: { type: String, required: true },
  /** The phrases in the order they get the focus, a click each; every word when left out */
  steps: { type: Array as () => string[], default: undefined },
  /** One more click at the end, for the whole sentence again */
  whole: { type: Boolean, default: false },
  tag: { type: String, default: 'span' },
})

const phrases = computed(() => props.steps ?? wordsOf(props.text))
const places = computed(() => placesOf(props.text, phrases.value))
const parts = computed(() => partsOf(props.text, places.value))
const { taken, active, settled } = useClickSteps(phrases.value.length + (props.whole ? 1 : 0))
const focus = computed(() => active.value && taken.value > 0 ? places.value[taken.value - 1] ?? null : null)
const lit = (part: Part) => !focus.value || (part.start >= focus.value[0] && part.end <= focus.value[1])
</script>

<style scoped>
.focus-text-settled > span { transition: opacity var(--motion-base, 0.4s) var(--motion-ease, ease); }
.focus-text-dim { opacity: var(--focus-text-dim, var(--step-dim, 0.35)); }

@media (prefers-reduced-motion: reduce) {
  .focus-text-settled > span { transition: none; }
}

/* In gradient text the letters are cut out of the title's own background,
   which knows no opacity: they are dimmed by the slide's color over them */
:is(h1, .slide-title h2, [class*="gradient-text"]) .focus-text > span {
  background: none;
  -webkit-text-fill-color: transparent;
  transition-property: -webkit-text-fill-color;
}
:is(h1, .slide-title h2, [class*="gradient-text"]) .focus-text > .focus-text-dim {
  opacity: 1;
  -webkit-text-fill-color: color-mix(in srgb, var(--slide-bg, var(--dark-bg)) calc(100% - 100% * var(--focus-text-dim, var(--step-dim, 0.35))), transparent);
}
html.print-mode:not(.print-clicks) .focus-text-dim {
  opacity: 1;
  -webkit-text-fill-color: inherit;
}
</style>
