/** What a component without content writes: its `text`, `value` or `words`, the
 *  last of a list (where its clicks end) */
const written = (tag: string) => {
  const m = /\s:?(?:text|value|words)=(?:"([^"]*)"|'([^']*)')/.exec(tag)
  const value = m?.[1] ?? m?.[2] ?? ''
  return / :(?:text|value|words)=/.test(tag) ? [...value.matchAll(/'([^']*)'/g)].at(-1)?.[1] ?? value : value
}

/** A slide's title as plain text: Slidev keeps the heading's Markdown and HTML
 *  ("`cuBLAS` and **bold**", "Two<br>lines") */
export const plainTitle = (title: unknown): string => String(title ?? '')
  .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/(`+)(.+?)\1/g, (_, _ticks, code: string) => code.replace(/[<>*_~$]/g, c => `&#${c.charCodeAt(0)};`))
  .replace(/<[A-Z][^>]*\/>/g, written)
  .replace(/<(\/?)[A-Z][^>]*>/g, '') // <TextIn>: around letters of the title
  .replace(/<\/?[a-z][^>]*>/gi, ' ')
  .replace(/(\*\*|__|~~)(?=\S)(.+?)(?<=\S)\1/g, '$2')
  .replace(/(?<![\p{L}\p{N}*_])([*_])(?=\S)(.+?)(?<=\S)\1(?![\p{L}\p{N}*_])/gu, '$2')
  .replace(/\$([^$]+)\$/g, '$1')
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ')
  .trim()
