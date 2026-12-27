/** A slide's title as plain text: Slidev keeps the heading's Markdown and HTML
 *  ("`cuBLAS` and **bold**", "Two<br>lines") */
export const plainTitle = (title: unknown): string => String(title ?? '')
  .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/(`+)(.+?)\1/g, (_, _ticks, code: string) => code.replace(/[<>*_~$]/g, c => `&#${c.charCodeAt(0)};`))
  .replace(/<\/?[a-z][^>]*>/gi, ' ')
  .replace(/(\*\*|__|~~)(?=\S)(.+?)(?<=\S)\1/g, '$2')
  .replace(/(?<![\p{L}\p{N}*_])([*_])(?=\S)(.+?)(?<=\S)\1(?![\p{L}\p{N}*_])/gu, '$2')
  .replace(/\$([^$]+)\$/g, '$1')
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ')
  .trim()
