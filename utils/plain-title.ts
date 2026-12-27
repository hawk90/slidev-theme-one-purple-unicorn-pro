/** A tag's inside, up to its end: a `>` in quotes isn't it */
const ATTRIBUTES = `(?:[^>"']|"[^"]*"|'[^']*')*`
const EMPTY_COMPONENT = new RegExp(`<[A-Z](?:[^>"'/]|/(?!>)|"[^"]*"|'[^']*')*/>`, 'g')
const COMPONENT = new RegExp(`</?[A-Z]${ATTRIBUTES}>`, 'g')
const TAG = new RegExp(`</?[a-z]${ATTRIBUTES}>`, 'g')

/** What a component without content writes: its `text`, `value` or `words`, the
 *  last of a list (where its clicks end) */
function written(tag: string): string {
  const [, bound, inDouble, inSingle] = /\s(:?)(?:text|value|words)=(?:"([^"]*)"|'([^']*)')/.exec(tag) ?? []
  const value = inDouble ?? inSingle ?? ''
  if (!bound) return value
  const last = [...value.matchAll(/(["'`])(.*?)\1|-?\d[\d.]*/g)].at(-1)
  return last ? last[2] ?? last[0] : ''
}

/** A slide's title as plain text: Slidev keeps the heading's Markdown and HTML
 *  ("`cuBLAS` and **bold**", "Two<br>lines") */
export const plainTitle = (title: unknown): string => String(title ?? '')
  .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/(`+)(.+?)\1/g, (_, _ticks, code: string) => code.replace(/[<>*_~$]/g, c => `&#${c.charCodeAt(0)};`))
  .replace(EMPTY_COMPONENT, written)
  .replace(COMPONENT, '') // <TextIn>: around letters of the title
  .replace(TAG, ' ')
  .replace(/(\*\*|__|~~)(?=\S)(.+?)(?<=\S)\1/g, '$2')
  .replace(/(?<![\p{L}\p{N}*_])([*_])(?=\S)(.+?)(?<=\S)\1(?![\p{L}\p{N}*_])/gu, '$2')
  .replace(/\$([^$]+)\$/g, '$1')
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ')
  .trim()
