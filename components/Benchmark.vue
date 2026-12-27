<template>
  <!-- Benchmark bars: one per result, the winner lit, each with its value and
       how it compares to the baseline (the first); the bars grow in once the
       slide has arrived -->
  <div ref="root" class="benchmark" :class="{ 'bm-growing': growing, 'bm-narrow': narrow }">
    <div v-if="title" class="bm-title">{{ title }}</div>
    <div v-for="(r, i) in rows" :key="i" class="bm-row" :class="{ 'bm-winner': r.winner }">
      <span class="bm-label">{{ r.label }}</span>
      <div class="bm-track">
        <div class="bm-bar" :style="{ width: `${r.share * 100}%`, transitionDelay: `${growthDelay(i, rows.length)}, 0s` }" />
      </div>
      <span class="bm-value num">{{ r.text }}</span>
      <span class="bm-ratio num">{{ r.ratio }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { benchmarkRows } from '../utils/benchmark'
import { growthDelay } from '../utils/chart'
import { useElementSize } from '../utils/element-size'
import { useGrowing } from '../utils/slide-motion'

const props = defineProps({
  /** [{ label, value }]: the first is the baseline */
  results: { type: Array as () => { label: string, value: number }[], required: true },
  unit: { type: String, default: '' },
  /** true: smaller wins (time, latency); false: bigger wins (throughput) */
  lowerIsBetter: { type: Boolean, default: true },
  title: { type: String, default: '' },
})

const rows = computed(() => benchmarkRows(props.results, props.lowerIsBetter, props.unit))

const root = ref<HTMLElement>()
const size = useElementSize(root)
const narrow = computed(() => size.value.width > 0 && size.value.width < 480)
const growing = useGrowing(root)
</script>

<style scoped>
/* Variables: --benchmark-color, --benchmark-winner */
.benchmark {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0.75rem 0;
}

.bm-title {
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--text-secondary);
}

.bm-row {
  display: grid;
  grid-template-columns: minmax(6rem, 22%) 1fr 6rem 4rem;
  align-items: center;
  gap: 0.75rem;
  font-size: 0.8rem;
}

.bm-narrow .bm-row { grid-template-columns: minmax(0, 1fr) auto 3rem; gap: 0.2rem 0.5rem; }
.bm-narrow .bm-track { grid-area: 2 / 1 / 3 / -1; height: 0.7rem; }
.bm-narrow { gap: 0.7rem; }

.bm-label { text-wrap: pretty; color: var(--text-primary); font-weight: 600; }

.bm-track {
  height: 1.1rem;
  border-radius: 4px;
  background: color-mix(in srgb, var(--text-muted) 14%, transparent);
  overflow: hidden;
}

.bm-bar {
  height: 100%;
  border-radius: 4px;
  background: color-mix(in srgb, var(--benchmark-color, var(--text-muted)) 55%, transparent);
  /* slides out of the track's left edge at its full length: the end stays round */
  transition: translate var(--motion-slow, 1.2s) var(--motion-ease, ease), width var(--motion-base, 0.4s) var(--motion-ease-move, ease);
}
.bm-growing .bm-bar { translate: -100% 0; transition: none; }

.bm-winner .bm-bar {
  background: var(--benchmark-winner, var(--gradient-primary));
  box-shadow: 0 0 10px color-mix(in srgb, var(--primary-400) 45%, transparent);
}

.bm-value { text-align: right; font-family: var(--font-mono); font-size: 0.75rem; color: var(--text-primary); }
.bm-ratio { text-align: right; font-family: var(--font-mono); font-size: 0.7rem; color: var(--text-secondary); }
.bm-winner :is(.bm-label, .bm-ratio) { color: var(--one-dark-green); font-weight: 700; }
</style>
