<template>
  <!-- Cells of different sizes in one tidy grid, under the title (the default
       slot). `areas` draws the grid in words, one line a row; each word is a
       cell and the name of its slot:
         areas:
           - big big stat
           - big big code
       and then `::big::`, `::stat::`, `::code::` in the slide. A picture alone
       in a cell fills it -->
  <div class="slidev-layout bento slide-bg-host">
    <SlideBackground />
    <slot />
    <div class="bento-grid" :class="{ stagger: entrance }" :style="{ gridTemplateAreas: grid.areas, gridTemplateColumns: `repeat(${grid.columns}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${grid.rows}, minmax(0, 1fr))` }">
      <div v-for="name in cells" :key="name" class="bento-cell" :style="{ gridArea: areaOf(name) }">
        <slot :name="name" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, useSlots, watchEffect } from 'vue'
import SlideBackground from '../components/internal/SlideBackground.vue'
import { areaOf, bentoOf } from '../utils/bento'

const props = defineProps({
  /** The grid in words: a list of rows, or a block of text */
  areas: { type: [Array, String] as unknown as () => string[] | string, default: undefined },
  /** The cells come in one after another once the slide has arrived */
  entrance: { type: Boolean, default: false },
})

const slots = useSlots()
const cells = computed(() => Object.keys(slots).filter(name => name !== 'default'))
const grid = computed(() => bentoOf(props.areas, cells.value))
watchEffect(() => {
  if (grid.value.warning) console.warn(`[theme] layout: bento, ${grid.value.warning}`)
})
</script>

<style scoped>
/* Variables: --bento-gap, --bento-padding, --bento-radius, --bento-bg */
.bento {
  display: flex;
  flex-direction: column;
}

.bento-grid {
  flex: 1;
  display: grid;
  gap: var(--bento-gap, 0.85rem);
  min-height: 0;
  margin-bottom: 2rem; /* clear of the footer line and the page number */
}

.bento-cell {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  min-height: 0;
  padding: var(--bento-padding, 0.9rem 1.15rem);
  border: 1px solid var(--border-default);
  border-radius: var(--bento-radius, var(--radius-lg));
  background: var(--bento-bg, var(--bg-secondary));
}
.bento-cell > :deep(:first-child) { margin-top: 0; }
.bento-cell > :deep(:last-child) { margin-bottom: 0; }
.bento-cell :deep(:is(h2, h3)) { margin-bottom: 0.35rem; }
.bento-cell :deep(p) { max-width: none; }
.bento-cell :deep(.slidev-code-wrapper) { margin: 0; }

/* the cell is the card already */
.bento-cell > :deep(.stat) {
  padding: 0;
  border: 0;
  background: none;
  box-shadow: none;
}

.bento-cell > :deep(:only-child:is(img, video)),
.bento-cell > :deep(p:only-child > :only-child:is(img, video)) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  border-radius: calc(var(--bento-radius, var(--radius-lg)) - 1px);
  object-fit: cover;
}
</style>
