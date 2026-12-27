<template>
  <!-- A radar (spider) chart in SVG: one polygon per series over the axes;
       the series grow out from the centre once the slide has arrived
       (exports show it drawn) -->
  <figure ref="root" class="radar" :class="{ 'radar-growing': growing }">
    <svg ref="svg" viewBox="-150 -130 300 260" class="radar-svg" :style="{ '--_font': `${font}px` }" role="img" :aria-label="title || 'Radar chart'">
      <g class="radar-grid">
        <polygon v-for="k in rings" :key="k" :points="attr(axes.map(() => k / rings))" />
        <line v-for="(p, i) in pts(axes.map(() => 1))" :key="i" x1="0" y1="0" :x2="p[0]" :y2="p[1]" />
      </g>
      <text
        v-for="(a, i) in axes"
        :key="i"
        class="radar-axis"
        :x="label(i)[0]"
        :y="label(i)[1]"
        :text-anchor="Math.abs(label(i)[0]) < 5 ? 'middle' : label(i)[0] > 0 ? 'start' : 'end'"
        dy="0.32em"
      >{{ named[i] }}<title v-if="named[i] !== a">{{ a }}</title></text>
      <g v-for="(s, si) in series" :key="si" class="radar-series" :style="{ '--_c': seriesColor(s, si), transitionDelay: `${si * 120}ms` }">
        <polygon class="radar-area" :points="attr(shown[si])" />
        <circle v-for="(p, i) in pts(shown[si])" :key="i" :cx="p[0]" :cy="p[1]" r="3" class="radar-dot" />
      </g>
    </svg>
    <ChartLegend :series="series" />
  </figure>
</template>

<script setup lang="ts">
import ChartLegend from './internal/ChartLegend.vue'
import { computed, ref } from 'vue'
import { fitLabels, radarPoints, seriesColor, toSeries, valuesBySeries } from '../utils/chart'
import { useElementSize } from '../utils/element-size'
import { useGrowing } from '../utils/slide-motion'
import { useTextWidth } from '../utils/text-width'
import { useTween } from '../utils/tween'

const props = defineProps({
  axes: { type: Array as () => string[], required: true },
  /** Numbers (one series), or [{ name, values, color }] */
  data: { type: Array, required: true },
  /** The outer ring's value (the largest value by default) */
  max: { type: Number, default: undefined },
  title: { type: String, default: '' },
})

const rings = 4
const FONT = 10 // the names', in the drawing's units (300 × 260)…
const LEAST = 10 // …and on the slide, in pixels: a small radar gets larger letters
const series = computed(() => toSeries(props.data).map(s => ({ ...s, values: props.axes.map((_, i) => s.values[i] || 0) })))
const top = computed(() => props.max ?? Math.max(1, ...series.value.flatMap(s => s.values)))
const root = ref<HTMLElement>()
const { values: drawn } = useTween(root, () => series.value.flatMap(s => s.values.map(v => v / top.value)))
const shown = computed(() => valuesBySeries(series.value, drawn.value))

// The names reach past the drawing, as far as its box is wide. Where they need
// more, the web gets smaller, and only then they are cut
const svg = ref<SVGSVGElement>()
const size = useElementSize(svg)
const widthOf = useTextWidth(svg)
const scale = computed(() => (size.value.width ? Math.min(size.value.width / 300, size.value.height / 260) : 1))
const font = computed(() => Math.max(FONT, LEAST / scale.value))
const half = computed(() => (size.value.width ? size.value.width / scale.value / 2 : Infinity))
const sides = computed(() => radarPoints(props.axes.map(() => 1), 1, 1).map(([x]) => Math.abs(x)))
const R = computed(() => Math.max(55, Math.min(100, ...props.axes.map((a, i) =>
  (sides.value[i] < 0.05 ? 100 : (half.value - widthOf.value(a, font.value) - font.value * 0.7) / sides.value[i] - 14)))))
const named = computed(() => props.axes.map((a, i) => {
  const x = sides.value[i] * (R.value + 14)
  return fitLabels([a], x < 5 ? half.value * 2 : half.value - x, font.value, widthOf.value)[0]
}))

const pts = (values: number[]) => radarPoints(values, 1, R.value)
const attr = (values: number[]) => pts(values).map(p => p.join(',')).join(' ')
const label = (i: number) => radarPoints(props.axes.map((_, j) => (j === i ? 1 : 0)), 1, R.value + 14)[i]

const growing = useGrowing(root)
</script>

<style scoped>
.radar { margin: 0.5rem 0; width: 100%; }
.radar-svg { display: block; width: 100%; height: auto; max-height: var(--radar-height, 17rem); overflow: visible; }
.radar-grid polygon,
.radar-grid line { fill: none; stroke: color-mix(in srgb, var(--text-muted) 28%, transparent); stroke-width: 1; }
.radar-axis { text-rendering: geometricPrecision; fill: var(--text-secondary); font-size: var(--_font); }
.radar-area { fill: color-mix(in srgb, var(--_c) 22%, transparent); stroke: var(--_c); stroke-width: 2; stroke-linejoin: round; }
.radar-dot { fill: var(--_c); }
/* scaled about the centre, the SVG origin (0, 0) */
.radar-series { transition: scale var(--motion-slow, 1.2s) var(--motion-ease, ease); }
.radar-growing .radar-series { scale: 0; transition: none; }

.chart-legend { justify-content: center; }
</style>
