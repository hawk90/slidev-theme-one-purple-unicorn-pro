<template>
  <!-- Text that comes in letter by letter, word by word or line by line. The
       text itself is never cut up: pieces are laid over it while they move
       (utils/text-pieces.ts), so it wraps, copies and exports as usual -->
  <component :is="tag" ref="root" class="text-in">
    <span class="text-in-text" :class="{ 'text-in-waiting': waiting }"><slot /></span>
    <span ref="overlay" class="text-in-pieces" aria-hidden="true" />
  </component>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { easingOf } from '../utils/chart'
import { durationMs } from '../utils/number'
import { onSlideArrival } from '../utils/slide-motion'
import type { Effect } from '../utils/text-in'
import { KEYFRAMES, otherGlyph, outlined, stepFor } from '../utils/text-in'
import type { Unit } from '../utils/text-pieces'
import { glyphsIn, overlayPiece, piecesOf } from '../utils/text-pieces'
import { animate } from '../utils/tween'

const props = defineProps({
  /** rise | blur | mask (up from behind the line) | decode (other letters settle into it) | draw (outlines, then filled) */
  effect: { type: String as () => Effect, default: 'rise' },
  /** letter | word | line; decode and draw go by letter */
  by: { type: String as () => Unit, default: 'word' },
  /** Between one piece and the next ("60ms"); 60ms, for letters 30ms */
  step: { type: String, default: '' },
  /** How long each piece takes; --motion-base × 1.5 */
  duration: { type: String, default: '' },
  /** Before the first ("0.3s") */
  delay: { type: String, default: '0s' },
  tag: { type: String, default: 'span' },
})

const root = ref<HTMLElement>()
const overlay = ref<HTMLElement>()
const waiting = ref(false)
let running: Animation[] = []
let stopDecoding = () => {}

function clear() {
  stopDecoding()
  running.forEach(a => a.cancel())
  running = []
  overlay.value?.replaceChildren()
}
function finish() {
  waiting.value = false
  clear()
}

async function play() {
  if (!root.value || !overlay.value) return finish()
  await document.fonts.ready
  const text = root.value
  const over = overlay.value
  const s = getComputedStyle(text)
  const unit = props.effect === 'decode' || props.effect === 'draw' ? 'letter' : props.by
  const pieces = piecesOf(glyphsIn(text, over), unit)
  if (!pieces.length) return finish()
  const step = stepFor(durationMs(props.step, unit === 'letter' ? 30 : unit === 'word' ? 60 : 120), pieces.at(-1)!.order + 1)
  const duration = durationMs(props.duration, durationMs(s.getPropertyValue('--motion-base'), 400) * (props.effect === 'draw' ? 3 : 1.5))
  const delay = durationMs(props.delay, 0)
  const ease = s.getPropertyValue('--motion-ease').trim() || 'ease-out'
  const laid = pieces.map(piece => ({ piece, ...overlayPiece(piece, text, over), at: delay + piece.order * step }))
  over.replaceChildren(...laid.map(p => p.el))

  if (props.effect === 'decode') {
    for (const { el, piece } of laid) if (!piece.whole) Object.assign(el.style, { width: `${piece.w}px`, textAlign: 'center', opacity: '0' })
    const total = laid.at(-1)!.at + duration
    stopDecoding = animate(total, easingOf('linear'), (p) => {
      if (p === 1) return finish()
      const now = p * total
      for (const { el, piece, at } of laid) {
        if (now < at) continue
        el.style.opacity = '1'
        if (piece.whole) continue
        const other = now < at + duration ? otherGlyph(piece.text, piece.order, Math.floor((now - at) / 55)) : null
        const shown = other ?? piece.text
        if (el.textContent !== shown) el.textContent = shown
      }
    })
    return
  }

  for (const { el, piece, paint, at } of laid) {
    const timing = { duration, delay: at, easing: ease, fill: 'both' as const }
    if (props.effect !== 'draw' || piece.whole) {
      running.push(el.animate(KEYFRAMES[props.effect === 'draw' ? 'rise' : props.effect], timing))
      continue
    }
    const { text: outline, length } = outlined(el, piece, paint)
    outline.style.strokeDasharray = `${length} ${length}`
    running.push(outline.animate([{ strokeDashoffset: length }, { strokeDashoffset: 0 }], { ...timing, easing: 'ease-in-out' }))
    running.push(outline.animate([{ fillOpacity: 0 }, { fillOpacity: 0, offset: 0.6 }, { fillOpacity: 1 }], { ...timing, easing: 'linear' }))
    running.push(outline.animate([{ strokeOpacity: 1 }, { strokeOpacity: 1, offset: 0.8 }, { strokeOpacity: 0 }], { ...timing, easing: 'linear' }))
  }
  const mine = running
  Promise.all(mine.map(a => a.finished)).then(() => { if (mine === running) finish() }, () => {}) // (cancelled)
}

onSlideArrival(root, () => {
  clear()
  waiting.value = true
}, play)
onBeforeUnmount(clear)
</script>

<style scoped>
.text-in { position: relative; }
.text-in-waiting { visibility: hidden; }
.text-in-pieces { position: absolute; top: 0; left: 0; pointer-events: none; user-select: none; }
</style>
