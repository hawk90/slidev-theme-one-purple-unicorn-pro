<template>
  <div class="slidev-layout columns-layout" :class="layoutClass">
    <div class="col-header">
      <slot />
    </div>
    <GridColumns
      :count="count"
      :widths="widths"
      :divider="divider"
      :labels="labels"
      :label-colors="labelColors"
    >
      <template v-for="name in ['left', 'center', 'right']" :key="name" #[name]>
        <slot :name="name" />
      </template>
    </GridColumns>
    <div class="col-bottom" :class="{ 'col-bottom-used': !!$slots.bottom }">
      <slot name="bottom" />
    </div>
  </div>
</template>

<script setup lang="ts">
import GridColumns from './GridColumns.vue'

// Shared by the two-cols and three-cols layouts: header (default slot),
// columns (left / center / right slots) and a full-width bottom slot
defineProps({
  layoutClass: { type: String, required: true },
  count: { type: Number, required: true },
  widths: { type: Array as () => (string | number)[], default: () => [] },
  divider: { type: Boolean, default: false },
  labels: { type: Array as () => string[], default: () => [] },
  labelColors: { type: Array as () => string[], default: () => [] },
})
</script>

<style scoped>
.columns-layout {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.col-header,
.col-bottom {
  flex-shrink: 0;
}

/* Above the footer line while it shows (set in global-bottom.vue)… */
.col-bottom {
  margin-bottom: var(--footer-clearance, 0px);
}
/* …and, with something in it, above all that is pinned at the bottom: the
   page number, a bottom stage indicator, a <Footnote> (--bottom-reserve,
   styles/blocks.css). An empty slot leaves the columns their height. */
.col-bottom-used {
  margin-bottom: var(--bottom-reserve, 0px);
}
</style>
