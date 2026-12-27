import { shallowRef } from 'vue'
import { escapeHtml } from './html.ts'

type Katex = typeof import('katex').default

// KaTeX (~260 KB, 78 KB gzip) is loaded only once a prop contains $…$, not
// for every deck that uses StoryBox / Timeline / ComplexityTable /
// PatternCard. richText reads this ref, so a component rendered before KaTeX
// arrived re-renders with the math once it has.
const katex = shallowRef<Katex | null>(null)
let loading: Promise<Katex> | undefined

export function loadKatex(): Promise<Katex> {
  // its styles too: Slidev adds them only to a deck with math in its Markdown,
  // and without them each formula shows twice
  loading ??= Promise.all([import('katex'), import('katex/dist/katex.min.css').catch(() => {})]) // (node --test has no CSS)
    .then(([m]) => (katex.value = m.default))
  return loading
}

/** Settles once KaTeX has loaded, if a prop asked for it (exports wait on this
 *  before capturing, so a PDF never shows a formula as plain text) */
export const katexSettled = (): Promise<unknown> => loading ?? Promise.resolve()

// Plain text with "x^y" exponents rendered as superscripts, `code` and
// **bold** as in Markdown (inside `code`, nothing else applies)
const plain = (s: string) => s
  .split(/(`[^`]+`)/)
  .map(part => part.length > 2 && part.startsWith('`') && part.endsWith('`')
    ? `<code>${escapeHtml(part.slice(1, -1))}</code>`
    : escapeHtml(part).replace(/\^(-?\w+)/g, '<sup>$1</sup>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>'))
  .join('')

// Render component prop text: $...$ as KaTeX math, the rest as escaped text
// (so props get the same math as Markdown, which does not reach inside props)
// Write \$ for a literal dollar sign.
const DOLLAR = '\u0000'

export function richText(text: unknown): string {
  const parts = String(text ?? '')
    .replace(/\\\$/g, DOLLAR)
    .split(/(\$[^$]+\$)/)
  const isMath = (part: string) => part.length > 2 && part.startsWith('$') && part.endsWith('$')
  const k = katex.value
  if (!k && parts.some(isMath)) void loadKatex()
  return parts
    .map(part =>
      !isMath(part)
        ? plain(part)
        // Until KaTeX arrives (a moment, once per deck): the formula as text
        : k ? k.renderToString(part.slice(1, -1), { throwOnError: false }) : plain(part.slice(1, -1)),
    )
    .join('')
    .replaceAll(DOLLAR, '$')
}
