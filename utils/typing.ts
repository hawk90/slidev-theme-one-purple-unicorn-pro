// The states a text goes through as it is typed (<Typewriter>).

import { INITIALS, putTogether, takeApart } from './hangul.ts'
import { letters } from './text-pieces.ts'

/** Vowels and finals typed with two keys: the place of the one the first key gives */
const VOWEL_FROM: Record<number, number> = { 9: 8, 10: 8, 11: 8, 14: 13, 15: 13, 16: 13, 19: 18 }
const FINAL_FROM: Record<number, number> = { 3: 1, 5: 4, 6: 4, 9: 8, 10: 8, 11: 8, 12: 8, 13: 8, 14: 8, 15: 8, 18: 17 }

/** A Hangul syllable as an input method builds it: 닭 is ㄷ, 다, 달, 닭. Others are typed at once. */
export function composing(letter: string): string[] {
  const jamo = takeApart(letter)
  if (!jamo) return [letter]
  const { initial, vowel, final } = jamo
  const syllable = (vowel: number, final = 0) => putTogether({ initial, vowel, final })
  const states = [INITIALS[initial]]
  if (vowel in VOWEL_FROM) states.push(syllable(VOWEL_FROM[vowel]))
  states.push(syllable(vowel))
  if (final in FINAL_FROM) states.push(syllable(vowel, FINAL_FROM[final]))
  if (final) states.push(letter)
  return states
}

/** `typed` shows, `rest` keeps its room */
export interface Typed { typed: string, rest: string }

/** Every state of typing `text`, one a key, from nothing to all of it */
export function typingStates(text: string): Typed[] {
  const all = letters(text)
  const states: Typed[] = [{ typed: '', rest: text }]
  all.forEach((letter, i) => {
    const before = all.slice(0, i).join('')
    const rest = all.slice(i + 1).join('')
    for (const state of composing(letter)) states.push({ typed: before + state, rest })
  })
  return states
}

/** Taking `text` back, a letter at a time */
export function deletingStates(text: string): Typed[] {
  const all = letters(text)
  return all.map((_, i) => all.length - 1 - i).map(n => ({ typed: all.slice(0, n).join(''), rest: all.slice(n).join('') }))
}
