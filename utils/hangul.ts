// A Hangul syllable and the jamo it is put together from, by their numbers in Unicode.

const FIRST = 0xAC00
const [VOWELS, FINALS] = [21, 28]
const COUNT = 19 * VOWELS * FINALS

export const INITIALS = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ']

/** `final` 0: without one */
export interface Jamo { initial: number, vowel: number, final: number }

/** null for what isn't a syllable */
export function takeApart(letter: string): Jamo | null {
  const code = letter.charCodeAt(0) - FIRST
  if (letter.length !== 1 || !(code >= 0 && code < COUNT)) return null
  return { initial: Math.floor(code / (VOWELS * FINALS)), vowel: Math.floor(code / FINALS) % VOWELS, final: code % FINALS }
}

export const putTogether = ({ initial, vowel, final }: Jamo) =>
  String.fromCharCode(FIRST + (initial * VOWELS + vowel) * FINALS + final)
