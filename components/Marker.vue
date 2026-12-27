<template>
  <!-- A highlighter drawn behind a phrase, from its start to its end across
       line breaks, once the slide has arrived or on a click (v-mark.highlight
       is the hand-drawn one, over the text and on clicks only) -->
  <mark ref="root" class="marker" :class="{ 'marker-off': waiting || (click && !taken), 'marker-still': waiting || !settled }" :style="{ '--_ink': ink }">
    <slot />
  </mark>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useClickSteps } from '../utils/click-steps'
import type { ColorName } from '../utils/colors'
import { COLOR_NAMES } from '../utils/colors'
import { useGrowing } from '../utils/slide-motion'

const props = defineProps({
  /** A theme color name (yellow), or any CSS color */
  color: { type: String, default: 'yellow' },
  /** Wait for a click (it counts in the slide's clicks) */
  click: Boolean,
})

const root = ref<HTMLElement>()
const { taken, settled } = useClickSteps(props.click ? 1 : 0)
const growing = useGrowing(root)
const waiting = computed(() => growing.value && !props.click)
// Ink, not text: light mode's darkened colors would look like mud
const ink = computed(() => {
  if (!COLOR_NAMES.includes(props.color as ColorName)) return props.color
  if (props.color === 'primary') return 'var(--_root-primary-400, var(--primary-400))'
  return props.color === 'gray' ? 'var(--text-muted)' : `var(--_root-one-dark-${props.color}, var(--one-dark-${props.color}))`
})
</script>

<style scoped>
/* (doubled: a cover title gives what is in it the title's own background) */
.marker.marker {
  --_strength: 38%;
  --_band: color-mix(in srgb, var(--_ink) var(--marker-strength, var(--_strength)), transparent);
  background: linear-gradient(var(--_band), var(--_band)) no-repeat 0 60% / 100% var(--marker-height, 88%);
  color: inherit;
  padding: 0.05em 0.15em;
  margin: 0 -0.15em;
  border-radius: 0.2em;
  transition: background-size var(--marker-duration, var(--motion-slow, 1.2s)) var(--motion-ease-move, ease-in-out);
}
html.dark .marker.marker,
.slide-dark .marker.marker { --_strength: 26%; }
.marker.marker-off { background-size: 0 var(--marker-height, 88%); }
.marker.marker-still { transition: none; }

/* In a gradient title the ink would cover the letters: they are plain on it */
:is(h1, h2) .marker.marker {
  color: var(--text-primary);
  -webkit-text-fill-color: currentColor;
}

@media (prefers-reduced-motion: reduce) {
  .marker.marker { transition: none; }
}
.print-mode .marker.marker { transition: none; }
</style>
