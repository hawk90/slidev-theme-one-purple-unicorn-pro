<template>
  <!-- A number whose digits roll to it, each in its own column, once the slide
       has arrived and whenever it changes. The text itself stays one string:
       the reels are laid over it while they move -->
  <span ref="root" class="rolling-number num">
    <span ref="text" :class="{ 'rolling-number-moving': moving }">{{ shown }}</span>
    <span ref="overlay" class="rolling-number-reels" aria-hidden="true" />
  </span>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useClickSteps } from '../utils/click-steps'
import { durationMs, parseNumber } from '../utils/number'
import { placeNames, reel } from '../utils/rolling'
import { isStill, onSlideArrival } from '../utils/slide-motion'
import type { Glyph } from '../utils/text-pieces'
import { glyphsIn, overlayPiece, paintBehind } from '../utils/text-pieces'

const props = defineProps({
  /** As written ("$4.2M", "1,024", 98.5), or a list: the next one on each click */
  value: { type: [String, Number, Array] as unknown as () => string | number | (string | number)[], required: true },
})

const values = computed(() => [props.value].flat().map(String))
const { taken, settled } = useClickSteps(values.value.length - 1)
const shown = computed(() => values.value[Math.max(0, Math.min(taken.value, values.value.length - 1))] ?? '')

const root = ref<HTMLElement>()
const text = ref<HTMLElement>()
const overlay = ref<HTMLElement>()
const moving = ref(false)
let running: Animation[] = []

function rest() {
  running.forEach(a => a.cancel())
  running = []
  overlay.value?.replaceChildren()
  moving.value = false
}
onBeforeUnmount(rest)

/** Where each place of the number is now */
function places(written: string): Map<string, Glyph> {
  const names = placeNames(written)
  const glyphs = text.value && overlay.value ? glyphsIn(text.value, overlay.value) : []
  return new Map(glyphs.length === names.length ? glyphs.map((g, i) => [names[i], g]) : [])
}

function roll(before: Map<string, Glyph>, up: boolean, width?: number) {
  const el = root.value
  const over = overlay.value
  const now = places(shown.value)
  rest()
  if (!el || !over || !now.size) return
  const s = getComputedStyle(el)
  const duration = durationMs(s.getPropertyValue('--_duration'), 1200)
  if (!duration) return
  const easing = 'cubic-bezier(0.22, 0.8, 0.24, 1)'
  // what comes after it glides to its new place
  if (width && width !== el.offsetWidth) {
    running.push(el.animate([{ width: `${width}px`, whiteSpace: 'nowrap' }, { width: `${el.offsetWidth}px`, whiteSpace: 'nowrap' }], { duration: duration * 0.5, easing }))
  }
  let digits = 0
  for (const [name, glyph] of now) {
    const old = before.get(name)
    const { el: piece } = overlayPiece({ ...glyph, order: 0 }, text.value!, over)
    over.append(piece)
    // a longer number moves the places it shares with the old one
    if (old && Math.abs(old.x - glyph.x) > 0.5) {
      running.push(piece.animate([{ translate: `${old.x - glyph.x}px 0` }, { translate: '0 0' }], { duration: duration * 0.5, easing }))
    }
    if (!/^\d$/.test(glyph.text)) {
      if (!old && before.size) running.push(piece.animate([{ opacity: 0 }, { opacity: 1 }], { duration: duration * 0.5, easing }))
      continue
    }
    const shownDigits = reel(old?.text, glyph.text, up)
    const strip = document.createElement('span')
    strip.className = 'rolling-number-strip'
    strip.append(...shownDigits.map((digit) => {
      const line = document.createElement('span')
      line.textContent = digit || ' '
      line.style.height = `${glyph.h}px`
      return line
    }))
    Object.assign(piece.style, { width: `${glyph.w}px`, height: `${glyph.h}px`, background: 'none' })
    piece.classList.add('rolling-number-window')
    piece.replaceChildren(strip)
    if (paintBehind(strip, glyph.from, glyph, text.value!, over)) {
      strip.style.backgroundSize = `${strip.style.backgroundSize.split(' ')[0]} 100%`
      strip.style.backgroundPositionY = '0'
    }
    running.push(strip.animate([{ translate: '0 0' }, { translate: `0 ${-(shownDigits.length - 1) * glyph.h}px` }], {
      duration: duration * 0.75, delay: Math.min(digits++ * 50, duration * 0.25), easing, fill: 'both',
    }))
  }
  if (!running.length) return
  moving.value = true
  const mine = running
  Promise.all(mine.map(a => a.finished)).then(() => { if (mine === running) rest() }, () => {}) // (cancelled)
}

onSlideArrival(root, () => {
  rest()
  moving.value = true // unseen until it rolls
}, async () => {
  await document.fonts.ready
  moving.value = false
  roll(new Map(), true)
})

watch(shown, async (now, before) => {
  if (!settled.value || isStill() || !root.value?.offsetWidth) return
  const old = places(before)
  const width = root.value.offsetWidth
  await nextTick()
  roll(old, (parseNumber(now)?.value ?? 0) >= (parseNumber(before)?.value ?? 0), width)
})
</script>

<style scoped>
/* Variable: --rolling-duration */
.rolling-number {
  --_duration: var(--rolling-duration, var(--motion-slow, 1.2s));
  position: relative;
  display: inline-block;
  max-width: 100%;
  font-variant-numeric: tabular-nums;
}
.rolling-number-moving { visibility: hidden; }
.rolling-number-reels { position: absolute; top: 0; left: 0; pointer-events: none; user-select: none; }
.rolling-number-reels :deep(.rolling-number-window) {
  overflow: hidden;
  text-align: center;
  mask-image: linear-gradient(transparent 4%, #000 20%, #000 80%, transparent 96%);
}
.rolling-number-reels :deep(.rolling-number-strip),
.rolling-number-reels :deep(.rolling-number-strip > span) { display: block; }
</style>
