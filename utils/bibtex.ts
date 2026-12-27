// A small BibTeX reader and formatter for citations (setup/preparser.ts):
// enough for the entries papers and talks cite (article, inproceedings,
// book, misc, online…).

export interface BibEntry { type: string, key: string, fields: Record<string, string> }

/** Read the entries of a .bib file (comments and @string/@preamble skipped) */
export function parseBibtex(text: string): BibEntry[] {
  const out: BibEntry[] = []
  const re = /@(\w+)\s*[{(]\s*([^,\s]+)\s*,/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    const type = m[1].toLowerCase()
    if (type === 'comment' || type === 'string' || type === 'preamble') continue
    // the entry's body: up to the brace that closes it
    let depth = 1
    let i = re.lastIndex
    for (; i < text.length && depth > 0; i++) {
      if (text[i] === '{' || text[i] === '(') depth++
      else if (text[i] === '}' || text[i] === ')') depth--
    }
    const body = text.slice(re.lastIndex, i - 1)
    re.lastIndex = i
    out.push({ type, key: m[2], fields: parseFields(body) })
  }
  return out
}

/** The index of the `}` that closes the brace before `from` (or the end) */
function closingBrace(s: string, from: number) {
  let depth = 1
  for (let i = from; i < s.length; i++) {
    if (s[i] === '{') depth++
    else if (s[i] === '}' && --depth === 0) return i
  }
  return s.length
}

function closingQuote(s: string, from: number) {
  for (let i = from; i < s.length; i++)
    if (s[i] === '"' && s[i - 1] !== '\\') return i
  return s.length
}

/** A field's value at `i`, in braces, quotes or bare, and where it ends */
function readValue(body: string, i: number): { value: string, end: number } {
  if (body[i] === '{' || body[i] === '"') {
    const close = body[i] === '{' ? closingBrace(body, i + 1) : closingQuote(body, i + 1)
    return { value: body.slice(i + 1, close), end: close + 1 }
  }
  const length = body.slice(i).search(/[,\n]/)
  const end = length === -1 ? body.length : i + length
  return { value: body.slice(i, end).trim(), end }
}

function parseFields(body: string): Record<string, string> {
  const fields: Record<string, string> = {}
  const name = /\s*([\w-]+)\s*=\s*/y
  for (let m = name.exec(body); m; m = name.exec(body)) {
    const { value, end } = readValue(body, name.lastIndex)
    fields[m[1].toLowerCase()] = clean(value)
    const comma = body.indexOf(',', end)
    if (comma === -1) break
    name.lastIndex = comma + 1
  }
  return fields
}

/** BibTeX text to plain text: braces, simple accents and escapes */
function clean(s: string): string {
  return s
    .replace(/\\[`'^"~=.]\{?(\w)\}?/g, '$1')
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
  if (people.length > max) return `${people[0]} et al.`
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
