<template>
  <!-- The series' names with their colors, when there is something to tell apart -->
  <div v-if="series.length > 1 || series[0]?.name" class="chart-legend">
    <span v-for="(s, i) in series" :key="i" class="chart-key" :style="{ '--_c': seriesColor(s, i) }">{{ s.name }}</span>
  </div>
</template>

<script setup lang="ts">
import type { Series } from '../../utils/chart'
import { seriesColor } from '../../utils/chart'

defineProps({ series: { type: Array as () => Series[], required: true } })
</script>

<style scoped>
.chart-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
  font-size: 0.75rem;
  color: var(--text-secondary);
}

.chart-key::before {
  content: '';
  display: inline-block;
  width: 0.7rem;
  height: 0.7rem;
  margin-right: 0.35rem;
  border-radius: 2px;
  background: var(--_c);
  vertical-align: -0.05rem;
}
</style>
