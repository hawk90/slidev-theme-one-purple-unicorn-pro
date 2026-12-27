<template>
  <!-- Text that comes in letter by letter, word by word or line by line. The
       text itself is never cut up: pieces are laid over it while they move
       (utils/text-pieces.ts), so it wraps, copies and exports as usual -->
  <component :is="tag" ref="root" class="text-in">
    <span :class="{ 'text-unseen': unseen }"><slot /></span>
    <span ref="overlay" class="text-pieces" aria-hidden="true" />
  </component>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useTextOverlay } from '../utils/animations'
import { easingOf } from '../utils/chart'
import { onSlideArrival } from '../utils/slide-motion'
import type { Effect } from '../utils/text-in'
import { KEYFRAMES, otherGlyph, outlined, timingOf, unitOf } from '../utils/text-in'
import type { Piece, Unit } from '../utils/text-pieces'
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

/** A piece laid over the text; `at`: when its turn comes */
interface Laid extends ReturnType<typeof overlayPiece> { piece: Piece, at: number }

const root = ref<HTMLElement>()
const { overlay, unseen, play, rest, restWhenDone } = useTextOverlay()
let stopDecoding = () => {}
onBeforeUnmount(() => stopDecoding())

/** Other letters of its kind in each place, until its own */
function decode(laid: Laid[], duration: number) {
  for (const { el, piece } of laid) if (!piece.whole) Object.assign(el.style, { width: `${piece.w}px`, textAlign: 'center', opacity: '0' })
  const total = laid.at(-1)!.at + duration
  stopDecoding = animate(total, easingOf('linear'), (p) => {
    if (p === 1) return rest()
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
}

/** The outline first, then filled */
function draw({ el, piece, paint }: Laid, timing: KeyframeAnimationOptions) {
  const { text, length } = outlined(el, piece, paint)
  text.style.strokeDasharray = `${length} ${length}`
  play(text, [{ strokeDashoffset: length }, { strokeDashoffset: 0 }], { ...timing, easing: 'ease-in-out' })
  play(text, [{ fillOpacity: 0 }, { fillOpacity: 0, offset: 0.6 }, { fillOpacity: 1 }], { ...timing, easing: 'linear' })
  play(text, [{ strokeOpacity: 1 }, { strokeOpacity: 1, offset: 0.8 }, { strokeOpacity: 0 }], { ...timing, easing: 'linear' })
}

function moveIn(one: Laid, timing: KeyframeAnimationOptions) {
  const { effect } = props
  if (effect === 'draw' && !one.piece.whole) return draw(one, timing)
  play(one.el, KEYFRAMES[effect === 'draw' || effect === 'decode' ? 'rise' : effect], timing)
}

function comeIn() {
  const [text, over] = [root.value, overlay.value]
  const unit = unitOf(props.effect, props.by)
  const pieces = text && over ? piecesOf(glyphsIn(text, over), unit) : []
  if (!text || !over || !pieces.length) return rest()
  const { step, duration, delay, easing } = timingOf(props, pieces.at(-1)!.order + 1, getComputedStyle(text))
  const laid = pieces.map(piece => ({ piece, ...overlayPiece(piece, text, over), at: delay + piece.order * step }))
  over.replaceChildren(...laid.map(p => p.el))
  if (props.effect === 'decode') return decode(laid, duration)
  for (const one of laid) moveIn(one, { duration, delay: one.at, easing, fill: 'both' })
  restWhenDone()
}

onSlideArrival(root, () => {
  stopDecoding()
  rest()
  unseen.value = true
}, comeIn, { fonts: true })
</script>

<style scoped>
.text-in { position: relative; }
</style>
