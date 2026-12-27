// Numbered references across a deck, at build time (setup/preparser.ts):
//
//   [@knuth1974]            a citation from the bibliography → [1]
//   \label{eq:roofline}     inside display math → \tag{1}; [@eq:roofline] → (1)
//   {#thm:amdahl}           anywhere → "1"; [@thm:amdahl] → Theorem 1
//   {#fig:…} {#tab:…}       the same, Figure / Table
//   <References />          the cited entries, in order of first citation
//
// Numbered in the order they appear in the deck file, not with CSS counters
// (which skip hidden slides and restart per slide).

import type { BibEntry } from './bibtex.ts'
import { formatEntry, shortEntry } from './bibtex.ts'
import { fenceWalker, replaceLines } from './fences.ts'

const NAMES: Record<string, string> = { thm: 'Theorem', lem: 'Lemma', def: 'Definition', fig: 'Figure', tab: 'Table', sec: 'Section', alg: 'Algorithm' }

export interface Numbered { cites: string[], labels: Map<string, number> }

const LABEL = /\\label\{((\w+):[\w.-]+)\}|\{#((\w+):[\w.-]+)\}/g
const CITE = /\[@([\w.:-]+(?:\s*;\s*@[\w.:-]+)*)\]/g

/** The keys in a `[@a; @b]` */
const keysOf = (body: string) => body.split(/\s*;\s*@?/).map(k => k.replace(/^@/, ''))

/** First pass: the order of citations and the number of each label */
export function collect(lines: string[], isBib: (key: string) => boolean): Numbered {
  const cites: string[] = []
  const labels = new Map<string, number>()
  const counters = new Map<string, number>()
  forEachText(lines, (text) => {
    for (const m of text.matchAll(LABEL)) {
      const id = m[1] ?? m[3]
      const kind = m[2] ?? m[4]
      if (labels.has(id)) continue
      const n = (counters.get(kind) ?? 0) + 1
      counters.set(kind, n)
      labels.set(id, n)
    }
    for (const m of text.matchAll(CITE)) {
      for (const key of keysOf(m[1])) {
        if (isBib(key) && !cites.includes(key)) cites.push(key)
      }
    }
  })
  return { cites, labels }
}

/** Calls fn on each line outside fenced code (and not inside inline code) */
function forEachText(lines: string[], fn: (text: string) => void) {
  const inCode = fenceWalker()
  for (const line of lines)
    if (!inCode(line)) fn(line.replace(/`[^`]*`/g, m => ' '.repeat(m.length)))
}

const escapeAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** The lines of a `<References from="…" to="…" all />` */
function referenceList(attrs: string, cites: string[], bib: Map<string, BibEntry>): string[] {
  const from = Number(/\bfrom="?(\d+)/.exec(attrs)?.[1] ?? 1)
  const to = Number(/\bto="?(\d+)/.exec(attrs)?.[1] ?? Infinity)
  const keys = /\ball\b/.test(attrs) ? [...new Set([...cites, ...bib.keys()])] : cites
  const items = keys.slice(Math.max(0, from - 1), to).flatMap(k => bib.get(k) ?? [])
  return [
    `<ol class="references" start="${from}">`,
    ...items.map(e => `<li id="ref-${escapeAttr(e.key)}">\n\n${formatEntry(e)}\n\n</li>`),
    '</ol>',
  ]
}

/** "(1)" for an equation, "Theorem 1" for the rest */
function labelText(key: string, n: number) {
  const kind = key.split(':')[0]
  return kind === 'eq' ? `(${n})` : `${NAMES[kind] ?? kind} ${n}`
}

const citeLink = (e: BibEntry, n: number) =>
  `<a class="cite" href="#ref-${escapeAttr(e.key)}" title="${escapeAttr(shortEntry(e))}">${n}</a>`

/** Second pass: rewrite the lines (outside code) with the numbers */
export function apply(lines: string[], { cites, labels }: Numbered, bib: Map<string, BibEntry>, warn: (msg: string) => void = () => {}) {
  const citation = (body: string) => {
    const keys = keysOf(body)
    const parts = keys.map((key) => {
      const label = labels.get(key)
      if (label !== undefined) return labelText(key, label)
      const entry = cites.includes(key) && bib.get(key)
      if (entry) return citeLink(entry, cites.indexOf(key) + 1)
      warn(`no bibliography entry or label "${key}"`)
      return `?${key}`
    })
    // citations together in one bracket: [1, 3]; labels as words
    const allCites = keys.every(key => !labels.has(key) && cites.includes(key))
    return allCites ? `<span class="cite-group">[${parts.join(', ')}]</span>` : parts.join(', ')
  }
  const numbered = (text: string) => text
    .replace(LABEL, (_, eqId, _k, id) => (eqId ? `\\tag{${labels.get(eqId)}}` : String(labels.get(id) ?? '?')))
    .replace(CITE, (_, body: string) => citation(body))

  replaceLines(lines, (line) => {
    const refs = /^\s*<References\b([^>]*)\/?>\s*$/.exec(line)
    if (refs) return referenceList(refs[1], cites, bib)
    // keep inline code as it is: work on the parts between backticks
    return [line.split(/(`[^`]*`)/).map((part, i) => (i % 2 ? part : numbered(part))).join('')]
  })
}
