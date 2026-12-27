// Glossary tooltips: `glossary: { term: definition }` in the headmatter (the
// deck's) or on a slide (that slide's, on top). The first time a term appears
// in a slide's text it gets a dotted underline and its definition on hover;
// code, links, headings' gradient text and math are left alone. Terms match
// whole words; a Korean term matches before a particle too (메모리가, 메모리를),
// since Hangul runs on into its 조사.

import { watchPages } from './watch-pages.ts' // .ts: node --test loads this file directly

const HANGUL = /[ㄱ-ㆎ가-힣]$/
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** A pattern for the terms, longest first (so "shared memory" wins over "memory") */
export function glossaryPattern(terms: string[]): RegExp | null {
  const list = terms.map(t => t.trim()).filter(Boolean).sort((a, b) => b.length - a.length)
  if (!list.length) return null
  const alts = list.map(t => `${escapeRe(t)}${HANGUL.test(t) ? '' : '(?![\\p{L}\\p{N}_])'}`)
  return new RegExp(`(?<![\\p{L}\\p{N}_])(?:${alts.join('|')})`, 'giu')
}

/** The terms' entries keyed by lower case (lookups are case-insensitive) */
export function glossaryEntries(...maps: unknown[]): Map<string, { term: string, text: string }> {
  const out = new Map<string, { term: string, text: string }>()
  for (const m of maps) {
    if (!m || typeof m !== 'object') continue
    for (const [term, text] of Object.entries(m as Record<string, unknown>)) {
      if (typeof text === 'string' && term.trim()) out.set(term.trim().toLowerCase(), { term: term.trim(), text })
    }
  }
  return out
}

const SKIP = 'code, pre, a, kbd, .katex, .slidev-code-wrapper, h1, abbr, svg, button, .gloss, .no-glossary, .text-pieces, .typewriter, .swap-text, .focus-text, .split-flap'

type Entries = ReturnType<typeof glossaryEntries>

function markableTexts(root: Element) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (n.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  })
  const nodes: Text[] = []
  while (walker.nextNode()) nodes.push(walker.currentNode as Text)
  return nodes
}

/** Wrap `length` characters at `at` in the term's mark; returns the text after it */
function markTerm(node: Text, at: number, length: number, definition: string) {
  const term = node.splitText(at)
  const rest = term.splitText(length)
  const abbr = document.createElement('abbr')
  abbr.className = 'gloss'
  abbr.dataset.def = definition // the tooltip (CSS), not title: no second, native one
  abbr.setAttribute('aria-description', definition)
  abbr.dataset.term = term.data.toLowerCase()
  abbr.tabIndex = 0
  term.replaceWith(abbr)
  abbr.append(term)
  return rest
}

/** Mark the first use of each term in `root` (a slide's layout) */
function markGlossary(root: Element, entries: Entries) {
  const pattern = glossaryPattern([...entries.values()].map(e => e.term))
  if (!pattern) return
  const seen = new Set([...root.querySelectorAll<HTMLElement>('.gloss')].map(g => g.dataset.term))
  const nextIn = (text: string) => [...text.matchAll(pattern)].find(([term]) => entries.has(term.toLowerCase()) && !seen.has(term.toLowerCase()))
  for (let node of markableTexts(root)) {
    // a mark splits its node: go on in the text after it
    for (let m = nextIn(node.data); m; m = nextIn(node.data)) {
      const key = m[0].toLowerCase()
      seen.add(key)
      node = markTerm(node, m.index, m[0].length, entries.get(key)!.text)
    }
  }
}

/** Mark the slides as they show; `entriesFor(no)` gives a slide's glossary */
export function watchGlossary(entriesFor: (no: number) => Map<string, { term: string, text: string }>): () => void {
  return watchPages((page) => {
    const entries = entriesFor(Number(page.dataset.slidevNo))
    const layout = page.querySelector('.slidev-layout')
    if (entries.size && layout && !layout.querySelector('.slidev-slide-loading')) markGlossary(layout, entries)
  })
}
