// The confidential corner ribbon: what it says and where, from the
// headmatter's `confidential` and a slide's own.
//
//   confidential: true                       → "CONFIDENTIAL", top-right
//   confidential: 대외비                      → that label
//   confidential: { label, company, position: top-right | top-left }
//   confidentialOn: all (default) | openers  → every slide, or only cover /
//                                              intro / section / end
//   a slide's own `confidential`            → replaces the deck's there
//                                              (false: none; true: the deck's)

import { isOff, isOn } from './frontmatter.ts'
import { SECTION_LAYOUTS, TITLE_LAYOUTS } from './layouts.ts'

export interface Ribbon {
  label: string
  company: string
  position: 'top-right' | 'top-left'
  /** Font scale of each line, so a long label or company name fits the band */
  labelScale: number
  companyScale: number
}

const OPENERS = [...TITLE_LAYOUTS, ...SECTION_LAYOUTS]

/** How much to shrink a line that holds `fits` characters at full size; past
 *  `min` it stays readable and the band cuts it with "…" */
export function ribbonScale(text: string, fits: number, min = 0.7): number {
  return Math.max(min, Math.min(1, Math.round((fits / Math.max(text.length, 1)) * 100) / 100))
}

export interface RibbonInput {
  /** The headmatter's `confidential` and `confidentialOn` */
  deck?: unknown
  deckOn?: unknown
  /** The slide's own `confidential` */
  own?: unknown
  layout: string
  /** The first slide's frontmatter is the headmatter: its `own` is the deck's */
  isFirst?: boolean
}

const isGiven = (v: unknown) => v != null
const wantsRibbon = (v: unknown) => isGiven(v) && v !== '' && !isOff(v)
/** A label or `{ label, … }`, not a plain `true` */
const hasDetails = (v: unknown) => wantsRibbon(v) && !isOn(v)

/** The setting that counts on this slide; undefined: no ribbon */
function settingFor({ deck, deckOn, own, layout, isFirst }: RibbonInput) {
  if (!isFirst && isGiven(own)) {
    if (!wantsRibbon(own)) return undefined
    // a slide's plain `true` keeps the deck's label and company
    return !hasDetails(own) && hasDetails(deck) ? deck : own
  }
  if (!wantsRibbon(deck) || (deckOn === 'openers' && !OPENERS.includes(layout))) return undefined
  return deck
}

const textOr = (v: unknown, fallback: string) => (isGiven(v) && v !== '' ? String(v) : fallback)

export function ribbonOf(input: RibbonInput): Ribbon | null {
  const setting = settingFor(input)
  if (setting === undefined) return null
  const o = (typeof setting === 'object' ? setting : { label: hasDetails(setting) ? setting : '' }) as Record<string, unknown>
  const label = textOr(o.label, 'CONFIDENTIAL')
  const company = textOr(o.company, '')
  return {
    label,
    company,
    position: o.position === 'top-left' ? 'top-left' : 'top-right',
    labelScale: ribbonScale(label, 13),
    companyScale: ribbonScale(company, 18, 0.8),
  }
}
