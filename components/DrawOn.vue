<template>
  <!-- Draws the lines of the SVG inside it, as if by hand, once the slide has
       arrived (again on each visit); exports and reduced motion show them drawn -->
  <div ref="root" class="draw-on">
    <slot />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { easingOf } from '../utils/chart'
import { dashesUpTo, parseDashes } from '../utils/draw-on'
import { durationMs } from '../utils/number'
import { onSlideArrival } from '../utils/slide-motion'
import { animate } from '../utils/tween'

const props = defineProps({
  /** How long the drawing takes ("1.5s", "800ms") */
  duration: { type: String, default: '1.5s' },
})

const root = ref<HTMLElement>()

interface Stroke { el: SVGGeometryElement, total: number, dashes: number[], offset: number }
const SHAPES = 'path, line, polyline, polygon, circle, ellipse, rect'
const USED = ['stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity', 'marker-start', 'marker-mid', 'marker-end']
let strokes: Stroke[] = []
let own = new Map<SVGGeometryElement, string[]>()
let stop = () => {}

/** Draws every stroke up to `p` (0..1) of its length */
function draw(p: number) {
  for (const { el, total, dashes, offset } of strokes) {
    const s = el.style
    s.strokeDasharray = dashesUpTo(p * total, total, dashes, offset).join(' ')
    // the phase within one period: what dashesUpTo counts from
    const period = dashes.reduce((a, b) => a + b, 0)
    s.strokeDashoffset = String(period ? ((offset % period) + period) % period : 0)
    // (a round cap shows even on a dash of no length)
    s.strokeOpacity = p > 0 ? '' : '0'
    // an arrowhead comes with its end of the line (an ease-out's last bit is slow)
    s.setProperty('marker-start', p > 0 ? '' : 'none')
    s.setProperty('marker-mid', p >= 0.97 ? '' : 'none')
    s.setProperty('marker-end', p >= 0.97 ? '' : 'none')
  }
}

/** The SVG as it was written */
function restore() {
  stop()
  for (const [el, values] of own) USED.forEach((k, i) => el.style.setProperty(k, values[i]))
  own = new Map()
  strokes = []
}

onSlideArrival(root, () => {
  restore()
  for (const el of root.value?.querySelectorAll<SVGGeometryElement>(SHAPES) ?? []) {
    // the shapes of a marker, clip or pattern aren't lines of the drawing
    if (el.closest('defs, marker, clipPath, mask, pattern, symbol')) continue
    let total = 0
    try { total = el.getTotalLength() }
    catch {}
    if (!(total > 0)) continue
    const cs = getComputedStyle(el)
    // dashes count in the author's units when the shape has a pathLength
    const units = el.pathLength.baseVal
    own.set(el, USED.map(k => el.style.getPropertyValue(k)))
    strokes.push({ el, total: units > 0 ? units : total, dashes: parseDashes(cs.strokeDasharray), offset: Number.parseFloat(cs.strokeDashoffset) || 0 })
  }
  draw(0)
}, () => {
  if (!root.value) return
  stop()
  const ease = easingOf(getComputedStyle(root.value).getPropertyValue('--motion-ease') || 'ease')
  stop = animate(durationMs(props.duration, 1500), ease, p => (p < 1 ? draw(p) : restore()))
})
onBeforeUnmount(() => stop())
</script>
