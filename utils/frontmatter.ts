// Reading slide frontmatter and the deck's headmatter. Pure; used by the
// chrome (global-bottom.vue), the cover and utils/talk-info.ts.

import type { SlideInfo, SlidevConfig } from '@slidev/types'

export type Info = Record<string, unknown>

// (sourceIndex: its place in its own file; Slidev sends it but does not type it)
type SlideMeta = Pick<SlideInfo, 'index'> & Partial<Pick<SlideInfo, 'frontmatter'>> & { sourceIndex?: number }

/** Whether a slide (route meta.slide) carries the headmatter as its frontmatter:
 *  the deck's first, unless that one is hidden. `index` counts the shown slides
 *  only, so the next one has 0 too: that one has no `theme:` and comes later in
 *  its file (a first slide with `src:` may as well, but keeps the `theme:`) */
export const isHeadmatterSlide = (slide?: SlideMeta) =>
  slide?.index === 0 && (!slide.sourceIndex || slide.frontmatter?.theme !== undefined)

/** What a slide itself sets: nothing on the first, whose frontmatter is the deck's */
export const ownFrontmatter = (slide?: SlideMeta): Info =>
  isHeadmatterSlide(slide) ? {} : slide?.frontmatter ?? {}

/** The headmatter, from Slidev's `configs` (it keeps the headmatter even when
 *  the first slide is hidden). `configs` carries Slidev's defaults too: a deck
 *  without a title (and no heading on its first slide) has title "Slidev",
 *  which is not the talk's */
export const headmatterOf = (configs: { title?: unknown, [key: string]: unknown } | SlidevConfig): Info =>
  ({ ...configs, title: configs.title === 'Slidev' ? undefined : configs.title })

/** A frontmatter flag set off / on (YAML may give a string) */
export const isOff = (v: unknown) => v === false || v === 'false'
export const isOn = (v: unknown) => v === true || v === 'true'
