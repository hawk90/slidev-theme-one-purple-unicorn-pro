<template>
  <!-- A bar or line chart, drawn in SVG (no chart library): one or several
       series over `labels`, in the theme's colors; it grows in once the slide
       has arrived (exports show it drawn) -->
  <figure ref="root" class="chart" :class="{ 'chart-growing': growing }">
    <figcaption v-if="title" class="chart-title">{{ title }}</figcaption>
    <svg ref="svg" :viewBox="`0 0 ${W} ${H}`" class="chart-svg" :style="{ '--_font': `${font}px` }" role="img" :aria-label="title || 'Chart'">
      <!-- grid and axis labels: when the axis changes, the old lines fade as
           the new ones come in, all of them moving with the scale -->
      <g class="chart-grid">
        <template v-for="t in gridLines" :key="t.v">
          <line :x1="padL" :x2="W - PAD_R" :y1="y(t.v)" :y2="y(t.v)" :class="{ 'chart-zero': t.v === 0 && scale.bottom < 0 }" :opacity="t.opacity" />
          <text :x="padL - 6" :y="y(t.v)" dy="0.32em" text-anchor="end" :opacity="t.opacity">{{ tickLabel(t.v) }}</text>
        </template>
      </g>
      <g class="chart-labels">
        <text v-for="(l, i) in shownLabels" :key="l + i" :x="cx(i)" :y="H - font * 0.55" text-anchor="middle">{{ l }}<title v-if="l !== labels[i]">{{ labels[i] }}</title></text>
      </g>
      <!-- bars: the series side by side in each slot. They grow out of the
           zero line (cut off on its other side), up or down, so their corners
           stay round as they grow -->
      <template v-if="type === 'bar'">
        <clipPath :id="`${clipId}-up`"><rect x="0" y="-20" :width="W" :height="y(0) + 20" /></clipPath>
        <clipPath :id="`${clipId}-down`"><rect x="0" :y="y(0)" :width="W" :height="H" /></clipPath>
        <g v-for="(s, si) in series" :key="si" :style="{ '--_c': seriesColor(s, si) }">
          <g v-for="(v, i) in s.values" :key="i" :clip-path="`url(#${clipId}-${shown[si][i] < 0 ? 'down' : 'up'})`">
            <rect
              v-if="!Number.isNaN(shown[si][i])"
              class="chart-bar"
              :class="{ 'chart-bar-down': shown[si][i] < 0 }"
              :x="barX(si, i)"
              :y="Math.min(y(0), py(shown[si][i]))"
              :width="Math.max(1, barW - 2)"
              :height="Math.abs(y(0) - py(shown[si][i]))"
              :style="{ transitionDelay: barDelay(i) }"
            >
              <title>{{ s.name ? `${s.name}: ` : '' }}{{ labels[i] }} {{ v }}{{ unitSuffix }}</title>
            </rect>
          </g>
        </g>
      </template>
      <template v-else>
        <g v-for="(s, si) in series" :key="si" :style="{ '--_c': seriesColor(s, si) }">
          <path class="chart-line" :d="linePath(points[si], smooth)" pathLength="1" />
          <!-- each dot comes in as the line reaches it -->
          <template v-for="(v, i) in s.values" :key="i">
            <circle
              v-if="shown[si][i] <= drawn[1]"
              class="chart-dot"
              :cx="cx(i)"
              :cy="py(shown[si][i])"
              r="3.5"
              :style="{ transitionDelay: dotDelay(si, i) }"
            >
              <title>{{ s.name ? `${s.name}: ` : '' }}{{ labels[i] }} {{ v }}{{ unitSuffix }}</title>
            </circle>
          </template>
        </g>
      </template>
      <!-- a value above the top of the axis (`max`): a break near the end of
           its bar, or an arrow in place of its dot, and the value itself -->
      <g v-for="c in cuts" :key="`${c.si}-${c.i}`" class="chart-cut" :style="{ '--_c': seriesColor(series[c.si], c.si) }">
        <path v-if="type === 'bar'" class="chart-break" :d="`M${c.x - barW / 2 - 1},${PAD_T + 15}l${barW + 1},-6`" />
        <path v-else class="chart-arrow" :d="`M${c.x},${PAD_T - 5}l5,8h-10z`" />
        <text v-if="c.text" :x="c.x" :y="type === 'bar' ? PAD_T - 3 : PAD_T - 7" text-anchor="middle">{{ c.text }}</text>
      </g>
    </svg>
    <ChartLegend :series="series" />
  </figure>
</template>

<script setup lang="ts">
import ChartLegend from './internal/ChartLegend.vue'
import { computed, ref, useId, watch } from 'vue'
import { fitLabels, growthDelay, linePath, niceDomain, pointFractions, seriesColor, shortNumber, textWidth, timeAtProgress, toSeries, valuesBySeries } from '../utils/chart'
import { useElementSize } from '../utils/element-size'
import { durationMs } from '../utils/number'
import { useGrowing } from '../utils/slide-motion'
import { useTextWidth } from '../utils/text-width'
import { useTween } from '../utils/tween'

const props = defineProps({
  /** bar (default) | line */
  type: { type: String, default: 'bar' },
  /** Numbers (one series), or [{ name, values, color }]; null for a missing value */
  data: { type: Array, required: true },
  labels: { type: Array as () => string[], default: () => [] },
  title: { type: String, default: '' },
  unit: { type: String, default: '' },
  /** The top of the axis; by default a round number above the largest value.
   *  A value above it is marked as cut off */
  max: { type: Number, default: undefined },
  /** Lines: a smooth curve through the points (monotone: no overshoot); false: straight segments */
  smooth: { type: Boolean, default: true },
})

const W = 600
const PAD_R = 12
const PAD_T = 12
const FONT = 11 // the axes', in the drawing's units
const PIXELS = [10, 14] // …and on the slide: readable in a small chart, not huge in a wide one
const TALLEST = 380 // pixels: a chart as wide as the slide stays above the page number

const series = computed(() => toSeries(props.data))
const count = computed(() => Math.max(props.labels.length, ...series.value.map(s => s.values.length), 1))
const all = computed(() => series.value.flatMap(s => s.values))
const scale = computed(() => {
  const known = all.value.filter(v => !Number.isNaN(v))
  return niceDomain(Math.min(0, ...known), props.max ?? Math.max(0, ...known))
})
const ticks = computed(() => {
  const { bottom, top, step } = scale.value
  return Array.from({ length: Math.round((top - bottom) / step) + 1 }, (_, i) => (i + Math.round(bottom / step)) * step)
})
const unitSuffix = computed(() => (props.unit ? ` ${props.unit}` : ''))
const tickLabel = (v: number) => shortNumber(v) + (v === scale.value.top ? unitSuffix.value : '')
// (at FONT)
const tickRoom = computed(() => Math.max(48, 8 + Math.max(...ticks.value.map(v => textWidth(tickLabel(v), FONT)))))

// What is drawn: the axis, the room for its numbers and the values, gliding to
// new ones when the data changes (`:data="$clicks ? after : before"`)
const root = ref<HTMLElement>()
const svg = ref<SVGSVGElement>()
const size = useElementSize(svg)
/** The drawing's units per pixel */
const perPixel = computed(() => W / (size.value.width || W))
const H = computed(() => Math.min(W / 2, TALLEST * perPixel.value))
const font = computed(() => Math.min(PIXELS[1] * perPixel.value, Math.max(FONT, PIXELS[0] * perPixel.value)))
const padB = computed(() => 26 * font.value / FONT)
const { values: drawn, progress } = useTween(root, () => [scale.value.bottom, scale.value.top, tickRoom.value, ...all.value])
const shown = computed(() => valuesBySeries(series.value, drawn.value.slice(3)))
const padL = computed(() => drawn.value[2] * font.value / FONT)
const slot = computed(() => (W - padL.value - PAD_R) / count.value)
const widthOf = useTextWidth(svg)
const shownLabels = computed(() => fitLabels(props.labels.map(String), slot.value, font.value, widthOf.value))
const barW = computed(() => (slot.value * 0.76) / Math.max(1, series.value.length))
const cx = (i: number) => padL.value + slot.value * (i + 0.5)

const at = (v: number, bottom: number, top: number) => PAD_T + (1 - (v - bottom) / (top - bottom)) * (H.value - PAD_T - padB.value)
const y = (v: number) => at(v, drawn.value[0], drawn.value[1])
/** A value's place, held at the top of the axis */
const py = (v: number) => Math.max(PAD_T, y(v))

const oldTicks = ref<number[]>([])
watch(ticks, (_, before) => { oldTicks.value = before })
const gridLines = computed(() => {
  const p = progress.value
  if (p >= 1) return ticks.value.map(v => ({ v, opacity: 1 }))
  // one still outside the axis waits until it is on it
  const onAxis = (v: number) => y(v) >= PAD_T - 1 && y(v) <= H.value - padB.value + 1
  return [
    ...ticks.value.map(v => ({ v, opacity: !onAxis(v) ? 0 : oldTicks.value.includes(v) ? 1 : p })),
    ...oldTicks.value.filter(v => !ticks.value.includes(v)).map(v => ({ v, opacity: onAxis(v) ? 1 - p : 0 })),
  ]
})

const barX = (si: number, i: number) => cx(i) - slot.value / 2 + slot.value * 0.12 + si * barW.value
const cuts = computed(() => {
  const list = shown.value.flatMap((values, si) => values.flatMap((v, i) => (v > drawn.value[1] ? [{ si, i, v }] : [])))
  return list.map((c) => {
    if (props.type === 'bar') return { ...c, x: barX(c.si, c.i) + (barW.value - 2) / 2, text: shortNumber(c.v) }
    // lines cut at the same place share one text
    const here = list.filter(o => o.i === c.i)
    return { ...c, x: cx(c.i), text: here[0] === c ? here.map(o => shortNumber(o.v)).join(', ') : '' }
  })
})

const clipId = `chart-clip-${useId()}`
const barDelay = (i: number) => growthDelay(i, count.value)
const points = computed(() => series.value.map((s, si) => s.values.map((_, i): [number, number] => [cx(i), py(shown.value[si][i])])))
const fractions = computed(() => points.value.map(pointFractions))

// The line's own duration and curve, read when it plays (theme variables)
const lineTiming = ref({ fn: 'linear', ms: 0 })
// (the last one as the line is all but drawn: an ease-out's tail is long)
const dotDelay = (si: number, i: number) => `${Math.round(lineTiming.value.ms * timeAtProgress(lineTiming.value.fn, Math.min(0.97, fractions.value[si]?.[i] ?? 0)))}ms`
const growing = useGrowing(root, () => {
  // read before .chart-growing turns the transitions off
  const line = root.value?.querySelector('.chart-line')
  if (!line) return
  const cs = getComputedStyle(line)
  lineTiming.value = { fn: cs.transitionTimingFunction, ms: durationMs(cs.transitionDuration, 0) }
})
</script>

<style scoped>
.chart {
  margin: 0.75rem 0;
  width: 100%;
}

.chart-title {
  margin-bottom: 0.25rem;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--text-secondary);
}

.chart-svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
  font-family: var(--font-mono);
}

.chart-grid line { stroke: color-mix(in srgb, var(--text-muted) 25%, transparent); stroke-width: 1; }
.chart-grid .chart-zero { stroke: color-mix(in srgb, var(--text-muted) 80%, transparent); }
.chart-grid text,
.chart-labels text { text-rendering: geometricPrecision; fill: var(--text-secondary); font-size: var(--_font); }

.chart-bar {
  fill: var(--_c);
  rx: 3px;
  transform-box: fill-box;
  transition: translate var(--motion-slow, 1.2s) var(--motion-ease, ease);
}
.chart-growing .chart-bar { translate: 0 100%; transition: none; }
.chart-growing .chart-bar-down { translate: 0 -100%; }

.chart-line {
  fill: none;
  stroke: var(--_c);
  stroke-width: 2.5;
  stroke-linejoin: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 0;
  transition: stroke-dashoffset var(--motion-slow, 1.2s) var(--motion-ease, ease);
}
.chart-growing .chart-line { stroke-dashoffset: 1; transition: none; }

.chart-dot {
  fill: var(--_c);
  stroke: var(--slide-bg, var(--dark-bg));
  stroke-width: 1.5;
  transform-box: fill-box;
  transform-origin: center;
  transition: opacity calc(var(--motion-base, 0.4s) * 0.5) var(--motion-ease, ease), scale var(--motion-base, 0.4s) var(--motion-ease, ease);
}
.chart-growing .chart-dot { opacity: 0; scale: 0; transition: none; }

.chart-cut { transition: opacity calc(var(--motion-base, 0.4s) * 0.5) var(--motion-ease, ease) calc(var(--motion-slow, 1.2s) * 0.6); }
.chart-growing .chart-cut { opacity: 0; transition: none; }
.chart-cut text { fill: var(--text-primary); font-size: calc(var(--_font) * 0.9); font-weight: 600; }
.chart-break { fill: none; stroke: var(--slide-bg, var(--dark-bg)); stroke-width: 3; }
.chart-arrow { fill: var(--_c); }

.chart-legend { margin-top: 0.4rem; }
</style>
