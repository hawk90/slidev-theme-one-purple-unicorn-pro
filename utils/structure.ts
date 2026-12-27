// The deck's structure, stamped into its slides at parse time (setup/
// preparser.ts, with `structure: true` in the headmatter):
// - sections start where automatic stages do (utils/stages.ts): a `layout:
//   section` or `chapter` slide, or `chapter:` (a name, or `{ title }`); every slide after
//   one gets `sectionTitle` and `sectionNo` in its frontmatter, for layouts,
//   footers and `{{ $frontmatter.sectionTitle }}` in the text (not `section`:
//   slidev-addon-timing-bar reads that one);
// - transitions: `slide-left` into a new section, `slide-up` within one
//   (a slide's own `transition` wins);
// - `continued: true` (or a suffix, `continued: (계속)`) on a slide without its
//   own `# ` title carries the last title over: "Title (cont.)".

import { FENCED } from './fences.ts' // .ts: node --test loads this file directly
import { isOff } from './frontmatter.ts'
import { SECTION_LAYOUTS } from './layouts.ts'
import { chapterName } from './stages.ts'
import { plainTitle } from './plain-title.ts'

type Fm = Record<string, any>

export interface Structure { slides: number, section: string, sectionNo: number, lastTitle: string }

export const newStructure = (): Structure => ({ slides: 0, section: '', sectionNo: 0, lastTitle: '' })

/** The slide's `# ` title, outside code blocks */
const h1 = (content: string) => /^#\s+(.+?)\s*$/m.exec(content.replace(FENCED, ''))?.[1]

const startsSection = (fm: Fm) =>
  !isOff(fm.chapter) && (!!chapterName(fm.chapter) || SECTION_LAYOUTS.includes(fm.layout))

function enterSection(state: Structure, content: string, fm: Fm) {
  state.sectionNo++
  state.section = chapterName(fm.chapter) ?? (plainTitle(fm.title ?? h1(content)) || `Section ${state.sectionNo}`)
}

/** The last title carried over by a slide with `continued`; undefined: none */
function continuedTitle({ lastTitle }: Structure, { continued }: Fm) {
  if (!continued || isOff(continued) || !lastTitle) return undefined
  return `${lastTitle} ${typeof continued === 'string' ? continued : '(cont.)'}`
}

/** What a slide gets: `frontmatter` it doesn't have, and a title carried over */
export interface Stamp { frontmatter: Fm, heading?: string }

/** The next slide shown */
export function structureSlide(state: Structure, content: string, fm: Fm, transitions = true): Stamp {
  const stamp: Stamp = { frontmatter: {} }
  if (state.slides++ === 0) return stamp // the cover: the headmatter's slide
  const start = startsSection(fm)
  if (start) enterSection(state, content, fm)
  if (state.sectionNo > 0) {
    stamp.frontmatter.sectionTitle = fm.sectionTitle ?? state.section
    stamp.frontmatter.sectionNo = fm.sectionNo ?? state.sectionNo
  }
  if (transitions && fm.transition === undefined) stamp.frontmatter.transition = start ? 'slide-left' : 'slide-up'

  const own = h1(content)
  const carried = own ? undefined : continuedTitle(state, fm)
  if (carried) {
    stamp.frontmatter.title = fm.title ?? carried
    stamp.heading = carried
    return stamp
  }
  if (own || typeof fm.title === 'string') state.lastTitle = String(fm.title ?? own)
  return stamp
}
