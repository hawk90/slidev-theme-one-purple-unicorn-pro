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

interface Stroke { el: SVGGeometryElement, own: string[], total: number, dashes: number[], offset: number }
const SHAPES = 'path, line, polyline, polygon, circle, ellipse, rect'
const USED = ['stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity', 'marker-start', 'marker-mid', 'marker-end']
let strokes: Stroke[] = []
let stop = () => {}

function draw(p: number) {
  for (const { el, own, total, dashes, offset } of strokes) {
    // the phase within one period: what dashesUpTo counts from
    const period = dashes.reduce((a, b) => a + b, 0)
    const started = p > 0
    // an arrowhead comes with its end of the line (an ease-out's last bit is slow)
    const ended = p >= 0.97
    const values = [
      dashesUpTo(p * total, total, dashes, offset).join(' '),
      String(period ? ((offset % period) + period) % period : 0),
      // (a round cap shows even on a dash of no length)
      started ? own[2] : '0',
      started ? own[3] : 'none',
      ended ? own[4] : 'none',
      ended ? own[5] : 'none',
    ]
    USED.forEach((k, i) => el.style.setProperty(k, values[i]))
  }
}

function restore() {
  stop()
  for (const { el, own } of strokes) USED.forEach((k, i) => el.style.setProperty(k, own[i]))
  strokes = []
}

/** The stroke's length in the units its dashes count in */
function dashLength(el: SVGGeometryElement, length: number) {
  const units = el.pathLength.baseVal || length
  const m = el.getCTM()
  if (!m || getComputedStyle(el).vectorEffect !== 'non-scaling-stroke') return units
  // those dashes count on screen; measured along the line, as the two axes may
  // be stretched differently (preserveAspectRatio="none")
  const N = 200
  const pts = Array.from({ length: N + 1 }, (_, i) => el.getPointAtLength(length * i / N))
  const along = (f: (dx: number, dy: number) => number) =>
    pts.slice(1).reduce((sum, p, i) => sum + f(p.x - pts[i].x, p.y - pts[i].y), 0)
  const stretch = along((x, y) => Math.hypot(m.a * x + m.c * y, m.b * x + m.d * y)) / along(Math.hypot)
  return units * stretch
}

function collect() {
  for (const el of root.value?.querySelectorAll<SVGGeometryElement>(SHAPES) ?? []) {
    // the shapes of a marker, clip or pattern aren't lines of the drawing
    if (el.closest('defs, marker, clipPath, mask, pattern, symbol')) continue
    let length = 0
    try { length = el.getTotalLength() }
    catch {}
    if (!(length > 0)) continue
    const cs = getComputedStyle(el)
    strokes.push({
      el,
      own: USED.map(k => el.style.getPropertyValue(k)),
      total: dashLength(el, length),
      dashes: parseDashes(cs.strokeDasharray),
      offset: Number.parseFloat(cs.strokeDashoffset) || 0,
    })
  }
}

onSlideArrival(root, () => {
  restore()
  collect()
  draw(0)
}, () => {
  if (!root.value) return
  // again: sizes are known once the slide is on screen
  restore()
  collect()
  const ease = easingOf(getComputedStyle(root.value).getPropertyValue('--motion-ease') || 'ease')
  stop = animate(durationMs(props.duration, 1500), ease, p => (p < 1 ? draw(p) : restore()))
  draw(0)
})
onBeforeUnmount(() => stop())
</script>
