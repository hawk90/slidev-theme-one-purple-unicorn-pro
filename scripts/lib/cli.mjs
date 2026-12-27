// What the scripts share: the theme's folder, their options, a slide range.

import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const themeRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const VIEWPORT = { width: 1280, height: 720 }

const args = process.argv.slice(2)

/** `--name value` */
export const option = (name, fallback = '') => {
  const i = args.indexOf(`--${name}`)
  return i < 0 ? fallback : args[i + 1]
}
export const flag = name => args.includes(`--${name}`)
/** The deck files given */
export const decks = () => args.filter(a => a.endsWith('.md'))

/** The slides of "3-9", "4", or all `total` of them */
export function slideRange(text, total) {
  const [from = 1, to = text ? from : total] = text ? text.split('-').map(Number) : []
  return Array.from({ length: Math.min(to, total) - from + 1 }, (_, i) => from + i)
}
