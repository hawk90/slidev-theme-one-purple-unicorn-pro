// Where phrases are in a text (<FocusText>).

export interface Part { text: string, start: number, end: number }

/** Each phrase's place, looked for after the one before it, then from the start; null when it isn't there */
export function placesOf(text: string, phrases: string[]): ([number, number] | null)[] {
  let from = 0
  return phrases.map((phrase) => {
    let at = text.indexOf(phrase, from)
    if (at < 0) at = text.indexOf(phrase)
    if (!phrase || at < 0) return null
    from = at + phrase.length
    return [at, from]
  })
}

/** The words of a text, for when no phrases are named */
export const wordsOf = (text: string) => text.split(/\s+/).filter(Boolean)

/** The text cut where any place starts or ends */
export function partsOf(text: string, places: ([number, number] | null)[]): Part[] {
  const cuts = [...new Set([0, text.length, ...places.flatMap(p => p ?? [])])].sort((a, b) => a - b)
  return cuts.slice(1).map((end, i) => ({ text: text.slice(cuts[i], end), start: cuts[i], end }))
}
