<template>
  <!-- A number whose digits roll to it, each in its own column, once the slide
       has arrived and whenever it changes. The text itself stays one string:
       the reels are laid over it while they move -->
  <span ref="root" class="rolling-number num">
    <span ref="text" :class="{ 'text-unseen': unseen }">{{ shown }}</span>
    <span ref="overlay" class="text-pieces" aria-hidden="true" />
  </span>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useTextOverlay } from '../utils/animations'
import { useClickList } from '../utils/click-steps'
import { durationMs } from '../utils/number'
import { placeNames, reel, rollsUp } from '../utils/rolling'
import { isStill, onSlideArrival } from '../utils/slide-motion'
import type { Glyph } from '../utils/text-pieces'
import { glyphsIn, overlayPiece, paintBehind } from '../utils/text-pieces'

const props = defineProps({
  /** As written ("$4.2M", "1,024", 98.5), or a list: the next one on each click */
  value: { type: [String, Number, Array] as unknown as () => string | number | (string | number)[], required: true },
})

const values = computed(() => [props.value].flat().map(String))
const { item, settled } = useClickList(() => values.value)
const shown = computed(() => item.value ?? '')

const root = ref<HTMLElement>()
const text = ref<HTMLElement>()
const { overlay, unseen, play, rest, restWhenDone } = useTextOverlay()

const EASING = 'cubic-bezier(0.22, 0.8, 0.24, 1)'

/** Where each place of the number is now */
function places(written: string): Map<string, Glyph> {
  const names = placeNames(written)
  const glyphs = text.value && overlay.value ? glyphsIn(text.value, overlay.value) : []
  return new Map(glyphs.length === names.length ? glyphs.map((g, i) => [names[i], g]) : [])
}

/** Turns a piece into a window on a strip of digits; returns the strip, and how far it goes */
function reelIn(piece: HTMLElement, glyph: Glyph, digits: string[]) {
  const strip = document.createElement('span')
  strip.className = 'rolling-number-strip'
  strip.append(...digits.map((digit) => {
    const line = document.createElement('span')
    line.textContent = digit || ' '
    line.style.height = `${glyph.h}px`
    return line
  }))
  Object.assign(piece.style, { width: `${glyph.w}px`, height: `${glyph.h}px`, background: 'none' })
  piece.classList.add('rolling-number-window')
  piece.replaceChildren(strip)
  if (paintBehind(strip, glyph.from, glyph, text.value!, overlay.value!)) {
    strip.style.backgroundSize = `${strip.style.backgroundSize.split(' ')[0]} 100%`
    strip.style.backgroundPositionY = '0'
  }
  return { strip, way: (digits.length - 1) * glyph.h }
}

/** From the places and width before to those now */
function roll(before: Map<string, Glyph>, up: boolean, width?: number) {
  const [el, over] = [root.value, overlay.value]
  const now = places(shown.value)
  rest()
  if (!el || !over || !now.size) return
  const duration = durationMs(getComputedStyle(el).getPropertyValue('--_duration'), 1200)
  if (!duration) return
  const glide = { duration: duration * 0.5, easing: EASING }
  const laid = [...now].map(([name, glyph]) => ({ glyph, old: before.get(name), piece: overlayPiece({ ...glyph, order: 0 }, text.value!, over).el }))
  // what comes after it glides to its new place
  if (width && width !== el.offsetWidth) {
    play(el, [{ width: `${width}px`, whiteSpace: 'nowrap' }, { width: `${el.offsetWidth}px`, whiteSpace: 'nowrap' }], glide)
  }
  let turn = 0
  for (const { glyph, old, piece } of laid) {
    over.append(piece)
    // a longer number moves the places it shares with the old one
    if (old && Math.abs(old.x - glyph.x) > 0.5) play(piece, [{ translate: `${old.x - glyph.x}px 0` }, { translate: '0 0' }], glide)
    if (/^\d$/.test(glyph.text)) {
      const { strip, way } = reelIn(piece, glyph, reel(old?.text, glyph.text, up))
      play(strip, [{ translate: '0 0' }, { translate: `0 ${-way}px` }], {
        duration: duration * 0.75, delay: Math.min(turn++ * 50, duration * 0.25), easing: EASING, fill: 'both',
      })
    }
    else if (!old && before.size) {
      play(piece, [{ opacity: 0 }, { opacity: 1 }], glide)
    }
  }
  unseen.value = true
  restWhenDone()
}

onSlideArrival(root, () => {
  rest()
  unseen.value = true // until it rolls
}, () => {
  roll(new Map(), true)
}, { fonts: true })

watch(shown, async (now, before) => {
  if (!settled.value || isStill() || !root.value?.offsetWidth) return
  const old = places(before)
  const width = root.value.offsetWidth
  await nextTick()
  roll(old, rollsUp(before, now), width)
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
.rolling-number :deep(.rolling-number-window) {
  overflow: hidden;
  text-align: center;
  mask-image: linear-gradient(transparent 4%, #000 20%, #000 80%, transparent 96%);
}
.rolling-number :deep(.rolling-number-strip),
.rolling-number :deep(.rolling-number-strip > span) { display: block; }
</style>
