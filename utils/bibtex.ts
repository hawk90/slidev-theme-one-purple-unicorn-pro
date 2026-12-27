// A small BibTeX reader and formatter for citations (setup/preparser.ts):
// enough for the entries papers and talks cite (article, inproceedings,
// book, misc, online…).

export interface BibEntry { type: string, key: string, fields: Record<string, string> }

/** Reads a text from left to right */
class Reader {
  private pos = 0
  private readonly text: string
  constructor(text: string) { this.text = text }

  /** Moves to the next `char`; false when there is none */
  seek(char: string) {
    const at = this.text.indexOf(char, this.pos)
    this.pos = at < 0 ? this.text.length : at
    return at >= 0
  }

  /** Reads what `pattern` (sticky) matches here */
  eat(pattern: RegExp) {
    pattern.lastIndex = this.pos
    const m = pattern.exec(this.text)
    if (m) this.pos = pattern.lastIndex
    return m
  }

  /** Reads up to the `close` that no brace encloses, and past it */
  until(close: '}' | '"') {
    const start = this.pos
    for (let depth = 0; this.pos < this.text.length; this.pos++) {
      const c = this.text[this.pos]
      if (c === '\\') { this.pos++; continue }
      if (c === close && depth === 0) return this.text.slice(start, this.pos++)
      if (c === '{') depth++
      else if (c === '}') depth = Math.max(0, depth - 1)
    }
    return this.text.slice(start)
  }
}

// entry: @type{key, field, …}   (or in parentheses)
function readEntry(r: Reader): BibEntry | null {
  const head = r.eat(/@(\w+)\s*[{(]\s*/y)
  if (!head) { r.eat(/@/y); return null }
  const type = head[1].toLowerCase()
  if (['comment', 'string', 'preamble'].includes(type)) { r.until('}'); return null }
  const key = r.eat(/([^,\s]+)\s*,/y)?.[1]
  return key ? { type, key, fields: readFields(r) } : null
}

// field: name = value
function readFields(r: Reader) {
  const fields: BibEntry['fields'] = {}
  for (let name = r.eat(FIELD); name; name = r.eat(FIELD)) fields[name[1].toLowerCase()] = clean(readValue(r))
  return fields
}
const FIELD = /[\s,]*([\w-]+)\s*=\s*/y

// value: {…}, "…" or a bare word, joined by #
function readValue(r: Reader): string {
  const part = r.eat(/\{/y) ? r.until('}') : r.eat(/"/y) ? r.until('"') : r.eat(/[^,#\n})]*/y)![0].trim()
  return r.eat(/\s*#\s*/y) ? part + readValue(r) : part
}

/** Read the entries of a .bib file (comments and @string/@preamble skipped) */
export function parseBibtex(text: string): BibEntry[] {
  const r = new Reader(text)
  const entries: BibEntry[] = []
  while (r.seek('@')) {
    const entry = readEntry(r)
    if (entry) entries.push(entry)
  }
  return entries
}

// TeX's accents, as the combining marks that follow a letter
const ACCENTS: Record<string, string> = {
  '`': '\u0300', '\'': '\u0301', '^': '\u0302', '~': '\u0303', '=': '\u0304', u: '\u0306', '.': '\u0307',
  '"': '\u0308', r: '\u030A', H: '\u030B', v: '\u030C', c: '\u0327', k: '\u0328',
}
const LETTERS: Record<string, string> = { ss: 'ß', o: 'ø', O: 'Ø', l: 'ł', L: 'Ł', ae: 'æ', AE: 'Æ', oe: 'œ', OE: 'Œ', aa: 'å', AA: 'Å', i: 'i', j: 'j' }

/** BibTeX text to plain text: braces, accents and escapes */
function clean(s: string): string {
  return s
    .replace(/\\([`'^"~=.]\s*|[uvHckr](?:\s+|(?=\{)))(?:\{\s*\\?([a-z])\s*\}|\\?([a-z]))/gi, (_, accent: string, a?: string, b?: string) => ((a ?? b) + ACCENTS[accent.trim()]).normalize('NFC'))
    .replace(/\\(ss|ae|AE|oe|OE|aa|AA|[oOlLij])(?![a-z])\s*/gi, (whole, name: string) => LETTERS[name] ?? whole)
    .replace(/\\&/g, '&').replace(/\\%/g, '%').replace(/\\_/g, '_')
    .replace(/--/g, '–')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** "Last, First and Other, Name" → "First Last, Name Other" (3+: "et al.") */
export function formatAuthors(authors: string, max = 3): string {
  const people = authors.split(/\s+and\s+/).map(a => a.trim()).filter(Boolean).map((a) => {
    const [last, first] = a.split(/\s*,\s*/)
    return first ? `${first} ${last}` : last
  })
  if (people.length > max || people.at(-1) === 'others') return `${people[0]} et al.`
  if (people.length <= 2) return people.join(' and ')
  return `${people.slice(0, -1).join(', ')}, and ${people[people.length - 1]}`
}

const VENUES = ['journal', 'booktitle', 'publisher', 'howpublished', 'school', 'institution']

/** "Journal 12(3)" */
function venueText(f: BibEntry['fields']) {
  const venue = VENUES.map(k => f[k]).find(Boolean)
  if (!venue || !f.volume) return venue
  return `${venue} ${f.volume}${f.number ? `(${f.number})` : ''}`
}

const linkOf = (f: BibEntry['fields']) =>
  f.doi ? `https://doi.org/${f.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '')}` : f.url

/** One reference, as Markdown: authors, *title*, venue, year, and a link */
export function formatEntry({ fields: f }: BibEntry): string {
  const authors = f.author || f.editor
  const text = [authors && formatAuthors(authors), f.title && `*${f.title}*`, venueText(f), f.year].filter(Boolean).join(', ')
  const url = linkOf(f)
  return url ? `${text} [↗](${url}).` : `${text}.`
}

/** A short form for a citation's tooltip: "Author (year): title" */
export function shortEntry(e: BibEntry): string {
  const f = e.fields
  const who = f.author ? formatAuthors(f.author, 1) : ''
  return [who && `${who}${f.year ? ` (${f.year})` : ''}`, f.title].filter(Boolean).join(': ')
}
