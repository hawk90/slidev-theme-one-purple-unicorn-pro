// How the pieces of a text come in (<TextIn>).

import { colorStops, functionArgs, takeGradientAngle } from './print-canvas.ts'
import { durationMs, scatter } from './number.ts'
import { gradientLine } from './print-geometry.ts'
import type { Paint, Piece, Unit } from './text-pieces.ts'

export const EFFECTS = ['rise', 'blur', 'mask', 'decode', 'draw'] as const
export type Effect = typeof EFFECTS[number]

/** Between one piece and the next: `step`, less where they'd take over 1.2 s */
export const stepFor = (step: number, count: number) => Math.min(step, 1200 / Math.max(1, count - 1))

/** decode and draw go by letter */
export const unitOf = (effect: Effect, by: Unit): Unit => (effect === 'decode' || effect === 'draw' ? 'letter' : by)

const STEP_MS: Record<Unit, number> = { letter: 30, word: 60, line: 120 }

/** When the pieces of a text come and for how long: as asked for, else the theme's motion */
export function timingOf(asked: { effect: Effect, by: Unit, step: string, duration: string, delay: string }, count: number, style: CSSStyleDeclaration) {
  const base = durationMs(style.getPropertyValue('--motion-base'), 400)
  return {
    step: stepFor(durationMs(asked.step, STEP_MS[unitOf(asked.effect, asked.by)]), count),
    duration: durationMs(asked.duration, base * (asked.effect === 'draw' ? 3 : 1.5)),
    delay: durationMs(asked.delay, 0),
    easing: style.getPropertyValue('--motion-ease').trim() || 'ease-out',
  }
}

export const KEYFRAMES: Record<Exclude<Effect, 'decode' | 'draw'>, Keyframe[]> = {
  rise: [{ opacity: 0, translate: '0 0.5em' }, { opacity: 1, translate: '0 0' }],
  blur: [{ opacity: 0, filter: 'blur(0.35em)', scale: 1.06 }, { opacity: 1, filter: 'blur(0)', scale: 1 }],
  // from behind the line's lower edge, which the clip keeps in place
  mask: [{ translate: '0 100%', clipPath: 'inset(-10% -20% 100% -20%)' }, { translate: '0 0', clipPath: 'inset(-10% -20% -10% -20%)' }],
}

// by width too: a wide letter in a narrow one's place would run into the next
const GLYPHS: [RegExp, string][] = [
  [/[가-힣]/, '가나다라마바사아자차카타파하고노도로모보소오조초코토포호구누두루무부수우주추쿠투푸후'],
  [/[ijl]/, 'ijl'],
  [/[ftr]/, 'ftr'],
  [/[mw]/, 'mw'],
  [/I/, 'I'],
  [/[MW]/, 'MW'],
  [/\p{Lu}/u, 'ABCDEFGHKLNPRSTUVXYZ'],
  [/\p{Ll}/u, 'abcdeghknopqsuvxyz'],
  [/\d/, '0123456789'],
]

/** Another letter of the same kind (as wide, more or less), the same one for
 *  the same place and tick each time; null for what isn't a letter or digit */
export function otherGlyph(glyph: string, place: number, tick: number): string | null {
  const set = GLYPHS.find(([kind]) => kind.test(glyph))?.[1]
  if (!set) return null
  return set[scatter(place * 73 + tick * 151 + 17) % set.length]
}

const SVG = 'http://www.w3.org/2000/svg'
const make = (tag: string, attributes: Record<string, string | number>) => {
  const el = document.createElementNS(SVG, tag)
  for (const [k, v] of Object.entries(attributes)) el.setAttribute(k, String(v))
  return el
}

let nextId = 0
/** A title's gradient as an SVG one, over the same box */
function svgGradient(paint: Paint) {
  if (!paint.image.startsWith('linear-gradient')) return null
  const args = functionArgs(paint.image)
  const { x0, y0, x1, y1, len } = gradientLine(takeGradientAngle(args), 0, paint.w, paint.h)
  const id = `text-in-${nextId++}`
  const gradient = make('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: x0 + paint.x, y1: y0 + paint.y, x2: x1 + paint.x, y2: y1 + paint.y })
  for (const [offset, color] of colorStops(args, len)) {
    const stop = make('stop', { offset })
    ;(stop as SVGStopElement).style.stopColor = color
    gradient.append(stop)
  }
  return { id, gradient }
}

/** The piece as SVG text, whose outline can be drawn; its font is `el`'s */
export function outlined(el: HTMLElement, piece: Piece, paint: Paint | null) {
  const svg = make('svg', { width: piece.w, height: piece.h })
  svg.style.cssText = 'display: block; overflow: visible'
  const context = document.createElement('canvas').getContext('2d')
  const { fontStyle, fontWeight, fontSize, fontFamily, color } = el.style
  let ascent = piece.h * 0.8
  if (context) {
    context.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`
    const m = context.measureText(piece.text)
    ascent = piece.h * m.fontBoundingBoxAscent / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)
  }
  const text = make('text', { x: 0, y: ascent })
  text.textContent = piece.text
  const made = paint && svgGradient(paint)
  if (made) svg.append(made.gradient)
  const ink = made ? `url(#${made.id})` : color
  Object.assign(text.style, { fill: ink, stroke: ink, strokeWidth: `${Math.max(1, Number.parseFloat(fontSize) * 0.02)}px`, strokeLinejoin: 'round', webkitTextFillColor: 'initial' })
  svg.append(text)
  Object.assign(el.style, { background: 'none' })
  el.replaceChildren(svg)
  return { text, length: Number.parseFloat(fontSize) * 5 } // longer than any one contour
}
