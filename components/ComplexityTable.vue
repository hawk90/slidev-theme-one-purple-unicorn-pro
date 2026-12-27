<template>
  <div ref="root" class="complexity-table box-shell" :class="{ 'ct-narrow': narrow }">
    <div v-if="title" class="ct-title tint-chip">{{ title }}</div>
    <table>
      <thead>
        <tr>
          <th v-for="c in columns" :key="c.key">{{ c.label }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(row, i) in rows"
          :key="`row-${row.n}-${i}`"
          :class="{ 'ct-highlight': row.highlight }"
        >
          <td v-for="c in columns" :key="c.key" :class="`ct-${c.key}`" v-html="richText(row[c.key])" />
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script lang="ts">
interface Row {
  n: string
  target: string
  algo: string
  complexity?: string
  highlight?: boolean
}

const DEFAULT_ROWS: Row[] = [
  { n: '$N \\le 10$', target: '$O(N!)$', algo: 'Brute Force / Permutation', complexity: '$O(N!)$' },
  { n: '$N \\le 20$', target: '$O(2^N)$', algo: 'Bitmask DP / Backtracking', complexity: '$O(2^N \\cdot N)$' },
  { n: '$N \\le 500$', target: '$O(N^3)$', algo: 'Floyd-Warshall / DP', complexity: '$O(N^3)$' },
  { n: '$N \\le 5{,}000$', target: '$O(N^2)$', algo: 'DP / Brute Force', complexity: '$O(N^2)$' },
  { n: '$N \\le 10^5$', target: '$O(N \\log N)$', algo: 'Sort / Segment Tree', complexity: '$O(N \\log N)$' },
  { n: '$N \\le 10^6$', target: '$O(N)$', algo: 'Greedy / Linear Scan', complexity: '$O(N)$' },
  { n: '$N \\le 10^{18}$', target: '$O(\\log N)$', algo: 'Binary Search / Math', complexity: '$O(\\log N)$' },
]
</script>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useElementSize } from '../utils/element-size'

// Cells accept $...$ (KaTeX) and x^y (superscript)
import { richText } from '../utils/rich-text'

const props = defineProps({
  title: { type: String, default: '' },
  rows: {
    type: Array as () => Row[],
    default: () => DEFAULT_ROWS,
  },
  showComplexity: { type: Boolean, default: true },
})

const COLUMNS = [
  { key: 'n', label: 'N' },
  { key: 'target', label: 'Target' },
  { key: 'algo', label: 'Algorithm' },
  { key: 'complexity', label: 'Complexity' },
] as const

const columns = computed(() =>
  props.showComplexity ? COLUMNS : COLUMNS.filter(c => c.key !== 'complexity')
)

const root = ref<HTMLElement>()
const size = useElementSize(root)
const narrow = computed(() => size.value.width > 0 && size.value.width < 440)
</script>

<style scoped>
.complexity-table {
  --box-radius: var(--table-radius, var(--radius-lg));
}

.ct-title {
  font-weight: 700;
  font-size: 0.8rem;
  padding: 0.5rem 1rem;
  --tint: var(--primary-400);
  --tint-amount: 10%;
  border-bottom: 1px solid var(--border-default);
  letter-spacing: 0.02em;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.75rem;
  margin: 0;
  box-shadow: none;
  background: transparent;
}

thead {
  background: var(--bg-tertiary);
}

th {
  padding: 0.45rem 0.75rem;
  text-align: left;
  font-weight: 600;
  font-size: 0.65rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-primary);
  border-bottom: 1px solid var(--border-default);
}

td {
  padding: 0.4rem 0.75rem;
  border-top: 1px solid var(--border-default);
  color: var(--text-secondary);
}

tbody tr:hover {
  background: var(--bg-tertiary);
}

/* Also while hovered (tbody tr:hover is the heavier rule) */
.ct-highlight,
tbody tr.ct-highlight:hover {
  background: color-mix(in srgb, var(--primary-400) 8%, transparent);
}

.ct-highlight td {
  color: var(--text-primary);
}

/* a long name breaks where it has to; n and the complexity stay whole */
.ct-target,
.ct-algo { overflow-wrap: anywhere; }
.ct-narrow :is(th, td) { padding-inline: 0.3rem; }
.ct-narrow :deep(.katex) { font-size: 1em; }
.ct-narrow td.ct-algo { min-width: 4.6rem; } /* whole words */
.ct-narrow table { font-size: 0.65rem; }
.ct-narrow th { font-size: 0.55rem; letter-spacing: 0; }

.complexity-table :deep(sup) {
  font-size: 0.7em;
  line-height: 0;
}

.ct-n {
  font-family: var(--font-mono);
  font-weight: 600;
  color: var(--one-dark-cyan);
  white-space: nowrap;
}

.ct-target {
  font-family: var(--font-mono);
  color: var(--one-dark-yellow);
}

.ct-algo {
  color: var(--text-primary);
}

.ct-complexity {
  font-family: var(--font-mono);
  color: var(--one-dark-green);
  white-space: nowrap;
}


</style>
