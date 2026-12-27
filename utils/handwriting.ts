// Letters as the strokes of a pen, in the order they are written
// (<Handwriting>). A Hangul syllable is put together from its jamo, each in
// the part of the square it takes in that kind of syllable, so the order is
// the one taught: initial, vowel, final.
//
// Strokes are SVG path data with absolute M, L, H, V, Q and C. A jamo fills a
// box of 100 × 100; a Latin letter stands on y = 82 in a cell of 100.

import { letters } from './text-pieces.ts'

type Box = [x: number, y: number, w: number, h: number]
export interface Written { strokes: string[], advance: number, /** not one we can write */ typed?: string }

const TICK = 'M50 0 V13'
const ROUND = 'C22 8 8 28 8 51 C8 76 26 94 50 94 C74 94 92 76 92 51 C92 28 78 8 48 8'
const INITIAL: Record<string, string[]> = {
  ㄱ: ['M10 14 H86 Q86 58 62 96'],
  ㄴ: ['M14 8 V86 H92'],
  ㄷ: ['M12 14 H88', 'M14 14 V86 H92'],
  ㄹ: ['M12 10 H86 V48', 'M12 48 H86', 'M13 48 V90 H92'],
  ㅁ: ['M15 12 V90', 'M15 12 H86 V90', 'M15 89 H86'],
  ㅂ: ['M15 6 V92', 'M85 6 V92', 'M15 48 H85', 'M15 91 H85'],
  ㅅ: ['M52 8 Q46 62 8 94', 'M49 44 Q64 78 94 93'],
  ㅇ: [`M50 8 ${ROUND}`],
  ㅈ: ['M10 14 H86 Q66 68 8 94', 'M54 54 Q70 80 94 93'],
  ㅊ: [TICK, 'M10 27 H88 Q66 74 8 97', 'M54 60 Q70 84 94 96'],
  ㅋ: ['M10 14 H86 Q86 58 62 96', 'M12 52 H80'],
  ㅌ: ['M12 10 H88', 'M14 48 H86', 'M13 10 V90 H92'],
  ㅍ: ['M10 14 H90', 'M35 14 V86', 'M66 14 V86', 'M6 87 H94'],
  ㅎ: [TICK, 'M10 27 H90', 'M50 42 C24 42 18 58 18 70 C18 86 32 98 50 98 C68 98 82 86 82 70 C82 56 74 42 48 42'],
}
const TALL: Record<string, string[]> = {
  ㅏ: ['M36 0 V100', 'M36 46 H86'],
  ㅐ: ['M20 6 V92', 'M20 48 H66', 'M66 0 V100'],
  ㅑ: ['M36 0 V100', 'M36 34 H86', 'M36 60 H86'],
  ㅒ: ['M20 6 V92', 'M20 36 H66', 'M20 60 H66', 'M66 0 V100'],
  ㅓ: ['M6 46 H56', 'M56 0 V100'],
  ㅔ: ['M-6 46 H32', 'M32 6 V92', 'M72 0 V100'],
  ㅕ: ['M6 34 H56', 'M6 60 H56', 'M56 0 V100'],
  ㅖ: ['M-6 34 H32', 'M-6 60 H32', 'M32 6 V92', 'M72 0 V100'],
  ㅣ: ['M52 0 V100'],
}
const FLAT: Record<string, string[]> = {
  ㅗ: ['M50 8 V80', 'M0 82 H100'],
  ㅛ: ['M34 8 V80', 'M66 8 V80', 'M0 82 H100'],
  ㅜ: ['M0 18 H100', 'M50 18 V98'],
  ㅠ: ['M0 18 H100', 'M34 18 V98', 'M66 18 V98'],
  ㅡ: ['M0 50 H100'],
}
const INITIALS = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ']
const VOWELS = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗ', 'ㅗㅏ', 'ㅗㅐ', 'ㅗㅣ', 'ㅛ', 'ㅜ', 'ㅜㅓ', 'ㅜㅔ', 'ㅜㅣ', 'ㅠ', 'ㅡ', 'ㅡㅣ', 'ㅣ']
const FINALS = ['', 'ㄱ', 'ㄲ', 'ㄱㅅ', 'ㄴ', 'ㄴㅈ', 'ㄴㅎ', 'ㄷ', 'ㄹ', 'ㄹㄱ', 'ㄹㅁ', 'ㄹㅂ', 'ㄹㅅ', 'ㄹㅌ', 'ㄹㅍ', 'ㄹㅎ', 'ㅁ', 'ㅂ', 'ㅂㅅ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ']
const DOUBLED: Record<string, string> = { ㄲ: 'ㄱㄱ', ㄸ: 'ㄷㄷ', ㅃ: 'ㅂㅂ', ㅆ: 'ㅅㅅ', ㅉ: 'ㅈㅈ' }

/** Where the parts of a syllable are: initial, flat vowel, tall vowel, final */
const PARTS: Record<string, Partial<Record<'initial' | 'flat' | 'tall' | 'final', Box>>> = {
  'tall': { initial: [6, 16, 46, 60], tall: [58, 4, 38, 92] },
  'flat': { initial: [24, 8, 52, 42], flat: [5, 54, 90, 38] },
  'both': { initial: [10, 8, 44, 40], flat: [3, 52, 58, 32], tall: [62, 4, 36, 92] },
  'tall final': { initial: [8, 6, 44, 44], tall: [58, 0, 38, 56], final: [22, 63, 58, 35] },
  'flat final': { initial: [26, 0, 48, 30], flat: [5, 34, 90, 25], final: [24, 66, 54, 32] },
  'both final': { initial: [12, 2, 40, 30], flat: [3, 35, 56, 21], tall: [62, 0, 36, 58], final: [22, 65, 58, 33] },
}

/** Every pair of numbers of a path, moved */
function mapPath(path: string, x: (v: number) => number, y: (v: number) => number): string {
  return path.replace(/([MLHVQC])([^MLHVQC]*)/g, (_, command: string, rest: string) => {
    const numbers = rest.trim().split(/[\s,]+/).map(Number)
    return command + numbers.map((n, i) => {
      const vertical = command === 'V' || (command !== 'H' && i % 2 === 1)
      return Math.round((vertical ? y(n) : x(n)) * 10) / 10
    }).join(' ')
  })
}
const inBox = (strokes: string[], [bx, by, w, h]: Box) =>
  strokes.map(s => mapPath(s, v => bx + v * w / 100, v => by + v * h / 100))

/** One consonant, or two side by side */
function consonant(jamo: string, [x, y, w, h]: Box): string[] {
  const parts = [...(DOUBLED[jamo] ?? jamo)]
  const each = parts.length > 1 ? w * 0.56 : w
  const from = x - (each * parts.length - w) / 2
  return parts.flatMap((part, i) => inBox(INITIAL[part], [from + i * each, y, each * (parts.length > 1 ? 0.88 : 1), h]))
}

export function syllableStrokes(letter: string): string[] | null {
  const code = letter.charCodeAt(0) - 0xAC00
  if (letter.length !== 1 || !(code >= 0 && code <= 11171)) return null
  const vowels = [...VOWELS[Math.floor(code / 28) % 21]]
  const final = FINALS[code % 28]
  const flat = vowels.find(v => v in FLAT)
  const tall = vowels.find(v => v in TALL)
  const parts = PARTS[`${flat && tall ? 'both' : flat ? 'flat' : 'tall'}${final ? ' final' : ''}`]
  return [
    ...consonant(INITIALS[Math.floor(code / 588)], parts.initial!),
    ...(flat ? inBox(FLAT[flat], parts.flat!) : []),
    ...(tall ? inBox(TALL[tall], parts.tall!) : []),
    ...(final ? consonant(final, parts.final!) : []),
  ]
}

// Cap height 14, x-height 40, baseline 82, descenders to 104: [width, strokes]
const LATIN: Record<string, [number, ...string[]]> = {
  'a': [44, 'M36 48 C28 36 6 40 6 62 C6 84 28 88 36 66', 'M37 42 V72 Q37 82 43 81'],
  'b': [42, 'M8 12 V82', 'M8 58 C14 38 38 38 38 61 C38 86 14 88 8 70'],
  'c': [40, 'M36 47 C24 34 6 42 6 62 C6 84 26 88 37 74'],
  'd': [44, 'M36 50 C28 36 6 40 6 62 C6 84 28 88 36 68', 'M37 12 V72 Q37 82 43 81'],
  'e': [42, 'M7 62 H36 C38 36 6 34 6 62 C6 86 28 88 37 75'],
  'f': [30, 'M30 18 C20 8 14 16 14 28 V82', 'M4 42 H28'],
  'g': [44, 'M36 48 C28 36 6 40 6 60 C6 80 28 84 36 64', 'M37 42 V88 C37 106 14 108 8 96'],
  'h': [44, 'M8 12 V82', 'M8 60 C14 38 37 34 37 58 V82'],
  'i': [16, 'M8 42 V82', 'M8 26 L8.5 27'],
  'j': [20, 'M13 42 V92 C13 104 4 106 -1 100', 'M13 26 L13.5 27'],
  'k': [38, 'M8 12 V82', 'M34 42 L9 64', 'M17 58 L36 82'],
  'l': [18, 'M8 12 V72 Q8 83 16 80'],
  'm': [62, 'M8 42 V82', 'M8 58 C13 38 31 36 31 56 V82', 'M31 58 C36 38 55 36 55 56 V82'],
  'n': [44, 'M8 42 V82', 'M8 60 C14 38 37 34 37 58 V82'],
  'o': [44, 'M22 41 C6 41 5 82 22 82 C40 82 40 41 21 41'],
  'p': [42, 'M8 42 V104', 'M8 58 C14 38 38 38 38 61 C38 86 14 88 8 70'],
  'q': [44, 'M36 48 C28 36 6 40 6 62 C6 84 28 88 36 66', 'M37 42 V104'],
  'r': [30, 'M8 42 V82', 'M8 60 C12 42 22 38 29 43'],
  's': [36, 'M32 47 C24 38 7 40 8 50 C9 62 32 60 32 71 C32 84 12 85 5 76'],
  't': [30, 'M14 22 V70 C14 82 22 84 28 79', 'M4 42 H27'],
  'u': [44, 'M8 42 V64 C8 86 32 86 36 64', 'M37 42 V72 Q37 82 43 81'],
  'v': [40, 'M6 42 L20 82 L35 42'],
  'w': [56, 'M5 42 L16 82 L28 48 L40 82 L51 42'],
  'x': [38, 'M6 42 L33 82', 'M33 42 L5 82'],
  'y': [40, 'M6 42 L21 78', 'M36 42 L18 92 Q13 104 4 102'],
  'z': [38, 'M6 42 H33 L5 82 H35'],
  'A': [56, 'M28 14 L5 82', 'M28 14 L51 82', 'M13 58 H43'],
  'B': [48, 'M9 14 V82', 'M9 14 C44 12 44 44 10 46', 'M10 46 C50 46 50 84 9 82'],
  'C': [54, 'M47 26 C30 4 6 18 6 48 C6 80 32 94 49 72'],
  'D': [54, 'M9 14 V82', 'M9 14 C60 12 60 84 9 82'],
  'E': [46, 'M9 14 V82', 'M9 14 H41', 'M9 47 H36', 'M9 82 H43'],
  'F': [44, 'M9 14 V82', 'M9 14 H41', 'M9 47 H35'],
  'G': [58, 'M48 26 C30 4 6 18 6 48 C6 84 40 92 50 66 V52', 'M32 52 H54'],
  'H': [54, 'M9 14 V82', 'M46 14 V82', 'M9 47 H46'],
  'I': [18, 'M9 14 V82'],
  'J': [40, 'M31 14 V62 C31 86 8 86 5 68'],
  'K': [48, 'M9 14 V82', 'M43 14 L10 52', 'M20 42 L45 82'],
  'L': [44, 'M9 14 V82 H41'],
  'M': [64, 'M9 82 V14', 'M9 14 L32 60 L55 14', 'M55 14 V82'],
  'N': [54, 'M9 82 V14', 'M9 14 L45 82', 'M45 82 V14'],
  'O': [60, 'M30 14 C-2 14 -2 82 30 82 C62 82 62 14 28 14'],
  'P': [46, 'M9 14 V82', 'M9 14 C48 10 48 52 9 50'],
  'Q': [60, 'M30 14 C-2 14 -2 82 30 82 C62 82 62 14 28 14', 'M36 64 L56 88'],
  'R': [48, 'M9 14 V82', 'M9 14 C48 10 48 50 9 48', 'M22 49 L45 82'],
  'S': [46, 'M40 25 C30 8 8 12 8 30 C8 50 42 46 42 65 C42 86 14 88 5 70'],
  'T': [50, 'M4 14 H46', 'M25 14 V82'],
  'U': [54, 'M9 14 V56 C9 90 45 90 45 56 V14'],
  'V': [52, 'M5 14 L26 82 L47 14'],
  'W': [74, 'M5 14 L20 82 L37 26 L54 82 L69 14'],
  'X': [50, 'M7 14 L44 82', 'M44 14 L6 82'],
  'Y': [50, 'M5 14 L25 48', 'M46 14 L25 48 V82'],
  'Z': [48, 'M7 14 H43 L5 82 H45'],
  '0': [48, 'M24 14 C2 14 2 82 24 82 C46 82 46 14 23 14'],
  '1': [30, 'M7 28 L20 14 V82'],
  '2': [46, 'M7 30 C10 8 40 8 39 32 C38 48 18 62 6 82 H42'],
  '3': [46, 'M8 22 C18 8 40 12 38 30 C37 43 26 46 18 46 C32 46 42 52 41 65 C39 86 12 88 5 70'],
  '4': [48, 'M30 14 L5 60 H45', 'M35 40 V82'],
  '5': [46, 'M11 14 L9 44 C22 34 42 42 40 62 C38 86 12 88 5 72', 'M11 14 H39'],
  '6': [46, 'M34 14 C16 26 6 44 7 62 C8 86 40 88 40 62 C40 42 14 40 8 58'],
  '7': [44, 'M5 14 H40 Q24 44 18 82'],
  '8': [46, 'M37 26 C32 8 8 12 10 30 C12 46 40 48 40 65 C40 87 7 87 7 66 C7 50 38 44 37 26'],
  '9': [46, 'M38 34 C32 10 6 12 7 34 C8 54 34 54 38 34 C40 54 36 70 28 82'],
  '.': [18, 'M8 80 L8.6 81'],
  ',': [18, 'M9 78 Q10 86 5 92'],
  '!': [18, 'M9 14 V62', 'M9 80 L9.5 81'],
  '?': [40, 'M7 30 C8 8 36 8 34 30 C33 44 20 44 20 62', 'M20 80 L20.5 81'],
  '-': [36, 'M7 52 H29'],
  '+': [44, 'M22 34 V72', 'M4 53 H40'],
  '=': [44, 'M5 44 H39', 'M5 60 H39'],
  ':': [18, 'M8 50 L8.6 51', 'M8 78 L8.6 79'],
  '/': [40, 'M34 12 L6 90'],
  '\'': [16, 'M8 12 L7 26'],
  '"': [26, 'M8 12 L7 26', 'M18 12 L17 26'],
  '(': [24, 'M20 8 C4 28 4 74 20 94'],
  ')': [24, 'M5 8 C21 28 21 74 5 94'],
  '~': [44, 'M5 56 C12 42 20 46 24 52 C30 60 36 56 40 46'],
  '%': [56, 'M46 14 L10 82', 'M14 16 C2 16 2 38 14 38 C26 38 26 16 13 16', 'M42 60 C30 60 30 82 42 82 C54 82 54 60 41 60'],
  '#': [48, 'M18 20 L13 78', 'M36 20 L31 78', 'M5 38 H44', 'M4 60 H42'],
  '&': [56, 'M50 82 L14 36 C6 24 14 12 24 14 C36 16 34 32 22 42 C-2 60 6 82 22 82 C36 82 46 68 48 54'],
  '→': [64, 'M6 52 H56', 'M40 36 L57 52 L40 68'],
}

/** The same small number for the same place every time, −1 … 1 */
function wobble(seed: number): number {
  const hash = Math.imul(seed + 11, 2654435761) >>> 0
  return hash % 2001 / 1000 - 1
}

/** No hand draws a ruler's line: straight parts bow a little */
function bowed(path: string, seed: number): string {
  let x = 0
  let y = 0
  let part = 0
  return path.replace(/([MLHVQC])([^MLHVQC]*)/g, (all, command: string, rest: string) => {
    const n = rest.trim().split(/\s+/).map(Number)
    const [px, py] = [x, y]
    if (command === 'H') x = n[0]
    else if (command === 'V') y = n[0]
    else [x, y] = n.slice(-2)
    const long = Math.hypot(x - px, y - py)
    if (!'LHV'.includes(command) || long < 12) return command === 'H' || command === 'V' ? `L${x} ${y}` : all
    const bow = wobble(seed * 7 + part++) * long * 0.035
    const at = (v: number) => Math.round(v * 10) / 10
    return `Q${at((px + x) / 2 - (y - py) / long * bow)} ${at((py + y) / 2 + (x - px) / long * bow)} ${x} ${y}`
  })
}

/** One letter as written; `place` is its number in the text (no two alike) */
export function write(letter: string, place: number): Written {
  const syllable = syllableStrokes(letter)
  const latin = Object.hasOwn(LATIN, letter) ? LATIN[letter] : undefined
  const jamo = INITIAL[letter] ?? TALL[letter] ?? FLAT[letter]
  if (!syllable && !latin && !jamo) return { strokes: [], advance: 96, typed: letter }
  const [advance, ...drawn] = latin ?? [98, ...(syllable ?? inBox(jamo, [14, 14, 70, 70]))]
  const [dx, dy] = [wobble(place * 3) * 1.2, wobble(place * 3 + 1) * 2]
  return {
    advance: advance + 4,
    strokes: drawn.map((s, i) => bowed(mapPath(s, v => v + dx, v => v + dy), place * 13 + i)),
  }
}

/** A word: its letters side by side, in viewBox units */
export interface Word { text: string, width: number, letters: (Written & { x: number })[] }

export function writeWords(text: string): Word[] {
  let place = 0
  return text.split(/\s+/).filter(Boolean).map((word) => {
    let x = 0
    const written = letters(word).map((letter) => {
      const one = { ...write(letter, place++), x }
      x += one.advance
      return one
    })
    return { text: word, width: x, letters: written }
  })
}
