// The talk's details, written once in the headmatter and shown by the cover
// (layouts/cover.vue) and the footer line (global-bottom.vue):
//
//   title: …              # Slidev's own
//   author: Jane Doe      # Slidev's own (also the PDF/PPTX author): one name
//   authors:              # several people, each a name or { name, affiliation }
//   affiliation: …
//   event: GTC 2026
//   date: '2026-10-09'
//   logo: /logo.svg       # from public/

import type { Info } from './frontmatter.ts'
import { isOff, isOn } from './frontmatter.ts'

interface Person { name: string, affiliation?: string }

const isEmpty = (v: unknown) => v == null || v === '' || typeof v === 'boolean'

/** A value as text: `date: 2026-10-09` comes from YAML as a Date */
const text = (v: unknown) => isEmpty(v) ? '' : v instanceof Date ? v.toISOString().slice(0, 10) : String(v)

/** `authors` (a list) or else `author` */
export function people(info: Info): Person[] {
  const list = info.authors ?? info.author
  return (Array.isArray(list) ? list : [list]).flatMap((p): Person[] => {
    const { name, affiliation } = p && typeof p === 'object' ? p as Info : { name: p, affiliation: undefined }
    return text(name) ? [{ name: text(name), ...(text(affiliation) && { affiliation: text(affiliation) }) }] : []
  })
}

const DETAILS = ['author', 'authors', 'affiliation', 'event', 'date', 'logo']

/** The deck's details with a cover's own on top */
function detailsOf(own: Info, deck: Info): Info {
  const info: Info = { ...deck }
  for (const k of DETAILS) if (own[k] !== undefined) info[k] = own[k]
  if (own.author !== undefined && own.authors === undefined) delete info.authors
  return info
}

/**
 * The details a cover shows, or null. The first slide shows them unless
 * `coverInfo: false`; another cover only with `coverInfo: true`, and its own
 * values replace the deck's.
 */
export function coverInfo(frontmatter: Info, headmatter: Info, isFirst: boolean) {
  const flag = frontmatter.coverInfo
  if (isOff(flag) || (!isFirst && !isOn(flag))) return null
  const info = detailsOf(frontmatter, headmatter)
  // A cover with its own people doesn't give them the deck's affiliation
  const ownPeople = !isFirst && [frontmatter.author, frontmatter.authors].some(v => v !== undefined)
  const result = {
    people: people(info),
    affiliation: text(ownPeople ? frontmatter.affiliation : info.affiliation),
    parts: [text(info.event), text(info.date)].filter(Boolean),
    logo: text(info.logo),
  }
  return result.people.length || result.affiliation || result.parts.length || result.logo ? result : null
}

const FOOTER_PARTS = ['title', 'author', 'event', 'date', 'logo']

/**
 * What the footer line shows: `true` → title · author · event · date and the
 * logo (those that are set); a list → those, in its order. Null when off.
 */
export function footerParts(value: unknown, headmatter: Info) {
  const keys = Array.isArray(value) ? value.map(String) : isOn(value) ? FOOTER_PARTS : null
  if (!keys) return null
  const parts = keys.filter(k => k !== 'logo').map((k) => {
    if (k === 'author' || k === 'authors') return people(headmatter).map(p => p.name).join(', ')
    return text(headmatter[k])
  }).filter(Boolean)
  return { text: parts.join(' · '), logo: keys.includes('logo') ? text(headmatter.logo) : '' }
}

/**
 * The footer setting for a slide: its own `footer` (false, true or a list)
 * replaces the deck's, `true` keeping the deck's list; without one, the
 * deck's, except on media layouts (`media`), where only a slide's own shows it.
 */
export function footerSetting(own: unknown, deck: unknown, media = false) {
  if (own === undefined) return media ? undefined : deck
  return isOn(own) && Array.isArray(deck) ? deck : own
}

// The frontmatter helpers lived here before frontmatter.ts
export { headmatterOf, isHeadmatterSlide, isOff, isOn } from './frontmatter.ts'
