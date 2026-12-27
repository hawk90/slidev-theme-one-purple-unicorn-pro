// What a slide shows along its bottom edge, and whether `fit` shrinks its
// content clear of that: the same for the shown slide (global-bottom.vue) and
// for its previews (slide-bottom.vue).

import { hasAutofitAddon } from './autofit.ts' // .ts: node --test loads this file directly
import type { Info } from './frontmatter.ts'
import { isOff, isOn, ownFrontmatter } from './frontmatter.ts'
import { ideOptions } from './ide.ts'
import { MEDIA_LAYOUTS, NO_PAGE_NUMBER_LAYOUTS } from './layouts.ts'
import { footerParts, footerSetting } from './talk-info.ts'

/** The footer line of a slide (`own`: what it sets itself), null without one */
export function footerOf(own: Info, headmatter: Info, layout: string) {
  if (NO_PAGE_NUMBER_LAYOUTS.includes(layout)) return null
  const parts = footerParts(footerSetting(own.footer, headmatter.footer, MEDIA_LAYOUTS.includes(layout)), headmatter)
  return parts && (parts.text || parts.logo) ? parts : null
}

/** The IDE chrome of a slide, null without it. `ide: true` on a slide keeps
 *  the headmatter's options */
export function ideOf(own: Info, headmatter: Info) {
  const v = own.ide
  if (v !== undefined && isOff(v)) return null
  const value = v === undefined || (isOn(v) && headmatter.ide) ? headmatter.ide : v
  return ideOptions(value, String(headmatter.title ?? ''))
}

/** Whether a slide shows its page number (some exports leave it out) */
export const hasPageNumber = (own: Info, headmatter: Info, layout: string) =>
  !NO_PAGE_NUMBER_LAYOUTS.includes(layout) && !isOff(own.pageNumber ?? headmatter.pageNumber)

/** Room the IDE status bar, or the line with the footer and the page number,
 *  takes from the layout's padding */
export const fitReserveOf = (ide: unknown, footer: unknown, pageNumber: boolean) => (ide ? 22 : footer || pageNumber ? 28 : 0)

/** `fit: true` on the slide, or in the headmatter (a slide's false wins). Not
 *  with the slide's own `zoom:`, nor with slidev-addon-autofit in the deck */
export const isFitted = (slide: Parameters<typeof ownFrontmatter>[0], headmatter: Info) =>
  slide?.frontmatter?.zoom === undefined && !hasAutofitAddon(headmatter.addons)
  && isOn(ownFrontmatter(slide).fit ?? headmatter.fit)
