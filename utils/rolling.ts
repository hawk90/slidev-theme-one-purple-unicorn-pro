// How the digits of a number written as text roll to another (<RollingNumber>).

import { parseNumber } from './number.ts'
import { letters } from './text-pieces.ts'

const isDigit = (letter: string | undefined) => !!letter && /^\d$/.test(letter)

/**
 * A name for each letter's place that stays the same from one number to the
 * next: counted from the decimal point for what is in the number (ones, tens,
 * the comma after thousands), from the near end for what is around it.
 */
export function placeNames(text: string): string[] {
  const all = letters(text)
  const first = all.findIndex(isDigit)
  const last = all.findLastIndex(isDigit)
  if (first < 0) return all.map((_, i) => `before ${i}`)
  const point = all.findIndex((letter, i) => i > first && i < last && letter === '.')
  const ones = point < 0 ? last : point - 1
  return all.map((_, i) => i < first ? `before ${first - i}` : i > last ? `after ${i - last}` : `${ones - i}`)
}

/** What a column shows on the way from one digit to the next: up through the
 *  digits for more, down for less; from nothing when the column is new */
export function reel(from: string | undefined, to: string, up: boolean): string[] {
  const start = isDigit(from) ? Number(from) : 0
  const end = Number(to)
  const steps = up ? (end - start + 10) % 10 : (start - end + 10) % 10
  const shown = Array.from({ length: steps + 1 }, (_, i) => String((start + (up ? i : -i) + 10) % 10))
  return isDigit(from) ? shown : ['', ...shown.slice(shown.length > 1 ? 1 : 0)]
}

/** Whether the digits go up from one number to the next: below zero they do as it falls */
export function rollsUp(before: string, now: string): boolean {
  const [from, to] = [before, now].map(text => parseNumber(text)?.value ?? 0)
  return from < 0 && to < 0 ? to <= from : to >= from
}
