<template>
  <!-- An Apache ECharts chart in the theme's colors (series palette, text,
       grid lines), for what the SVG <Chart> doesn't draw. ECharts is an
       optional peer dependency: `npm i -D echarts` in a deck that uses this
       (Slidev only loads the components a deck uses, so others don't need it).
       Drawn as SVG (sharp in exports, no animation there); it plays again
       each time the slide is shown. -->
  <div ref="root" class="echart" :style="{ height }">
    <div v-if="missing" class="echart-missing">Install <code>echarts</code> in the deck to draw this chart.</div>
  </div>
</template>

<script setup lang="ts">
import { useDarkMode } from '@slidev/client'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { easingOf, SERIES_COLORS } from '../utils/chart'
import { durationMs } from '../utils/number'
import { isStill, onSlideArrival } from '../utils/slide-motion'

const props = defineProps({
  /** An ECharts option object */
  option: { type: Object, required: true },
  height: { type: String, default: '18rem' },
})

const root = ref<HTMLElement>()
const missing = ref(false)
let chart: any = null

/** The theme's colors, read where the chart is (light mode, a dark slide) */
function palette(el: HTMLElement) {
  const cs = getComputedStyle(el)
  const read = (v: string) => {
    const name = /var\((--[\w-]+)\)/.exec(v)?.[1]
    return (name && cs.getPropertyValue(name).trim()) || v
  }
  return {
    color: SERIES_COLORS.map(read),
    text: cs.getPropertyValue('--text-secondary').trim() || '#a9b1d6',
    line: cs.getPropertyValue('--border-default').trim() || 'rgba(171,178,191,0.2)',
    font: cs.fontFamily,
    // the theme's timing, so it moves with the <Chart>s and <Radar>s beside it
    slow: durationMs(cs.getPropertyValue('--motion-slow'), 1200),
    base: durationMs(cs.getPropertyValue('--motion-base'), 400),
    ease: easingOf(cs.getPropertyValue('--motion-ease') || 'ease'),
  }
}

let echarts: any = null
async function load() {
  if (!echarts && !missing.value) {
    try {
      echarts = await import('echarts')
    }
    catch {
      missing.value = true
    }
  }
  return echarts
}

/**
 * One chart per mount. `replay` clears it first so the entrance plays from
 * nothing (a slide arrival); otherwise a changed option animates from what
 * is drawn.
 */
async function draw(replay = false) {
  if (!(await load()) || !root.value?.offsetWidth) return // hidden: drawn when it shows
  const p = palette(root.value)
  if (!chart) chart = echarts.init(root.value, null, { renderer: 'svg' })
  else chart.resize()
  if (replay) chart.clear()
  // axes get the theme's lines and labels only where the option has them
  // (a pie has none)
  const axis = { axisLine: { lineStyle: { color: p.line } }, splitLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.text } }
  const styled = (a: unknown) => (Array.isArray(a) ? a.map(x => ({ ...axis, ...x })) : a ? { ...axis, ...(a as object) } : undefined)
  const option: Record<string, unknown> = { ...props.option }
  for (const k of ['xAxis', 'yAxis']) if (option[k]) option[k] = styled(option[k])
  // series labels (a pie's) in the theme's text, without an outline: ECharts 6
  // draws them #333 with a white text border, which the global textStyle
  // doesn't reach; labels inside a shape keep ECharts' own contrast
  // The theme's timing, on each series: a series has its own defaults (a pie
  // ~1s), which the top-level settings don't reach. The option's own top-level
  // values, then a series' own, still win.
  const timing = {
    animationDuration: option.animationDuration ?? p.slow,
    animationEasing: option.animationEasing ?? p.ease,
    animationDurationUpdate: option.animationDurationUpdate ?? p.base,
    animationEasingUpdate: option.animationEasingUpdate ?? p.ease,
  }
  const plain = (s: any) => {
    const inside = /inside|center/i.test(String(s?.label?.position ?? ''))
    return { ...timing, ...s, label: { ...(inside ? {} : { color: p.text }), textBorderWidth: 0, textBorderColor: 'transparent', textShadowBlur: 0, ...s?.label } }
  }
  if (option.series) option.series = Array.isArray(option.series) ? option.series.map(plain) : plain(option.series)
  chart.setOption({
    color: p.color,
    textStyle: { color: p.text, fontFamily: p.font, textBorderWidth: 0 },
    legend: { textStyle: { color: p.text } },
    animation: !isStill(),
    ...timing,
    ...option,
  }, { notMerge: replay })
}

// Animated: empty while the slide comes in, drawn once it has arrived, again
// on each visit (the entrance is seen). Still: drawn when it has a size (its
// slide shows).
let sizes: ResizeObserver | undefined
onMounted(() => {
  sizes = new ResizeObserver(() => { if (isStill()) draw(); else if (root.value?.offsetWidth) chart?.resize() })
  if (root.value) sizes.observe(root.value)
})
onSlideArrival(root, () => chart?.clear(), () => draw(true))
watch(() => props.option, () => draw(), { deep: true })
const { isDark } = useDarkMode()
watch(isDark, () => draw(), { flush: 'post' }) // its colors are read, not CSS
onBeforeUnmount(() => { sizes?.disconnect(); chart?.dispose() })
</script>

<style scoped>
.echart {
  width: 100%;
  margin: 0.75rem 0;
}

.echart-missing {
  display: grid;
  place-items: center;
  height: 100%;
  border: 1px dashed var(--border-default);
  border-radius: var(--radius-lg);
  color: var(--text-secondary);
  font-size: 0.85rem;
}
</style>
