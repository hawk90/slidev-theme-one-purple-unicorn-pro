<template>
  <!-- A caption that crossfades with the step it belongs to (the old one out quickly) -->
  <component :is="tag" class="step-caption">
    <Transition name="step-caption" :css="settled">
      <span v-if="text" :key="step" v-html="richText(text)" />
    </Transition>
  </component>
</template>

<script setup lang="ts">
import { richText } from '../../utils/rich-text'

defineProps({
  tag: { type: String, default: 'div' },
  text: { type: String, default: '' },
  /** Another step, another caption: it fades even to the same text */
  step: { type: [Number, String], required: true },
  /** False until the first state is on the page (useClickSteps) */
  settled: { type: Boolean, required: true },
})
</script>

<style scoped>
.step-caption {
  display: grid;
  grid-template-columns: minmax(0, auto);
  text-align: center;
  font-size: 0.85rem;
  color: var(--text-secondary);
}
.step-caption > * { grid-area: 1 / 1; min-width: 0; }
.step-caption-enter-active { transition: opacity calc(var(--motion-base, 0.4s) * 0.75) var(--motion-ease) calc(var(--motion-base, 0.4s) * 0.25); }
.step-caption-leave-active { transition: opacity calc(var(--motion-base, 0.4s) * 0.25) var(--motion-ease); }
.step-caption-enter-from,
.step-caption-leave-to { opacity: 0; }
</style>
