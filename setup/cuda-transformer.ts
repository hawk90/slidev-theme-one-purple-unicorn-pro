// CUDA Syntax Transformer for Shiki
// Adds CUDA-specific highlighting on top of C++ base colors. It runs on every
// language (CUDA-Python decks use numba's cuda.threadIdx…), but not inside
// comments and strings (a "cudaMalloc failed" message stays a string).

import type { ShikiTransformer } from 'shiki'
import type { Content, Element } from './hast'
import { codeOf } from './hast.ts' // .ts: node --test loads this file directly
import { cudaTokens } from './cuda-tokens.ts' // .ts: node --test loads this file directly

const STYLES = new Map<string, string>()
for (const { words, color, bold, italic } of cudaTokens) {
  const style = `color:${color};${bold ? 'font-weight:bold;' : ''}${italic ? 'font-style:italic;' : ''}`
  for (const word of words.split(' ')) STYLES.set(word, style)
}

// Comments and strings are recognized by their color in the Shiki theme
// (spans carry colors, not scopes): `comment` and `string` in its tokenColors
interface ThemeLike { tokenColors?: { scope?: string | string[], settings?: { foreground?: string } }[] }
export function quietColors(theme: ThemeLike) {
  return (theme.tokenColors ?? [])
    .filter(t => [t.scope ?? []].flat().some(s => s === 'comment' || s === 'string'))
    .map(t => t.settings?.foreground)
    .filter((c): c is string => !!c)
}
// The theme's own (setup/themes/one-purple-unicorn.json), when not given
const THEME_QUIET = ['#5c6370', '#98c379']

type IsQuiet = (el: Element) => boolean
const quietTest = (colors: string[]): IsQuiet => {
  const re = new RegExp(`color:\\s*(${colors.map(c => c.replace(/[^#\w]/g, '')).join('|')})\\b`, 'i')
  return (el: Element) => re.test(String(el.properties?.style ?? ''))
}

interface Range { start: number, end: number, style: string }

/** A text cut at the ranges (in order), each in a styled span of its own */
function splitText(value: string, ranges: Range[]): Content[] {
  const text = (start: number, end?: number): Content[] => (value.slice(start, end) ? [{ type: 'text', value: value.slice(start, end) }] : [])
  return [
    ...ranges.flatMap(({ start, end, style }, i) => [
      ...text(ranges[i - 1]?.end ?? 0, start),
      { type: 'element', tagName: 'span', properties: { style }, children: text(start, end) } as Element,
    ]),
    ...text(ranges.at(-1)?.end ?? 0),
  ]
}

function processSpan(span: Element, isQuiet: IsQuiet) {
  if (span.tagName !== 'span' || !span.children || isQuiet(span)) return
  span.children = span.children.flatMap((child) => {
    if (child.type !== 'text') return [child]
    // \w+, so a name inside a longer word (mydim3, dim3x) is not one. Shiki
    // splits a number from what follows: in `3dim3`, `dim3` is marked
    const names = [...child.value.matchAll(/\w+/g)].flatMap(({ 0: name, index: start }) => {
      const style = STYLES.get(name)
      return style ? [{ start, end: start + name.length, style }] : []
    })
    return names.length ? splitText(child.value, names) : [child]
  })
}

const LAUNCH_STYLE = 'color:#ff6188;font-weight:bold;'
const KERNEL_STYLE = 'color:#a9dc76;font-weight:bold;'

// A kernel launch: name, optional template arguments (one level of nesting:
// foo<std::vector<int>>), <<<config>>>
const LAUNCH = /\b([A-Za-z_]\w*)\s*(?:<(?:[^<>;]|<[^<>;]*>)*>\s*)?(<<<)[^;]*?(>>>)/g

interface TextNode { parent: Element, index: number, start: number, value: string, quiet: boolean }

// The text nodes of a line, in order, with their parent, offset in the line,
// and whether they are in a comment or string
function textNodes(line: Element, isQuiet: IsQuiet): TextNode[] {
  const nodes: TextNode[] = []
  let start = 0
  const visit = (parent: Element, quiet: boolean) => parent.children.forEach((child, index) => {
    if (child.type === 'element') visit(child, quiet || isQuiet(child))
    if (child.type !== 'text' || parent === line) return // between the spans: only white space
    nodes.push({ parent, index, start, value: child.value, quiet })
    start += child.value.length
  })
  visit(line, false)
  return nodes
}

/** The kernel name and the <<< and >>> of each launch on a line of text,
 *  skipping launches that start in a comment or string (`quietAt`) */
export function launchRanges(text: string, quietAt: (i: number) => boolean = () => false): Range[] {
  const ranges: Range[] = []
  for (const m of text.matchAll(LAUNCH)) {
    const at = m.index!
    if (quietAt(at)) continue
    ranges.push({ start: at, end: at + m[1].length, style: KERNEL_STYLE })
    const open = at + m[0].indexOf('<<<', m[1].length)
    ranges.push({ start: open, end: open + 3, style: LAUNCH_STYLE })
    const close = at + m[0].length - 3
    ranges.push({ start: close, end: close + 3, style: LAUNCH_STYLE })
  }
  return ranges
}

// Split each text node at the range edges; last node first, so the earlier
// nodes' indexes hold
function splitAtRanges(nodes: TextNode[], ranges: Range[]) {
  for (const { parent, index, start, value } of nodes.toReversed()) {
    const inside = ranges
      .map(r => ({ ...r, start: Math.max(0, r.start - start), end: Math.min(value.length, r.end - start) }))
      .filter(r => r.start < r.end)
    if (inside.length) parent.children.splice(index, 1, ...splitText(value, inside))
  }
}

// Cross-span: style the kernel name and the <<< >>> of each launch. Shiki
// splits them unpredictably (`<<` + `<`, or `<float><<<` in one span), so
// ranges are found on the line's text and the text nodes split to fit.
function markKernelLaunch(codeNode: Element, isQuiet: IsQuiet) {
  for (const line of codeNode.children) {
    if (line.type !== 'element') continue
    const nodes = textNodes(line, isQuiet)
    const text = nodes.map(n => n.value).join('')
    if (!text.includes('<<<')) continue
    const quietAt = (i: number) => nodes.some(n => n.quiet && i >= n.start && i < n.start + n.value.length)
    const ranges = launchRanges(text, quietAt)
    if (ranges.length) splitAtRanges(nodes, ranges)
  }
}

/** `quiet`: the colors of comments and strings (quietColors(theme)), where
 *  names are left alone; by default this theme's */
export function cudaTransformer({ quiet = THEME_QUIET }: { quiet?: string[] } = {}): ShikiTransformer {
  const isQuiet = quietTest(quiet)
  return {
    name: 'cuda-highlighter',
    pre(node) {
      if (!this.source.includes('<<<')) return // no launch to mark
      const code = codeOf(node)
      if (code) {
        markKernelLaunch(code, isQuiet)
      }
    },
    span(node) {
      processSpan(node, isQuiet)
    },
  }
}
