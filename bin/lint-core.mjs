// The deck lint's checks (bin/lint.mjs), against layouts.json: slides
// in ({ no, frontmatter, content }), problems out.
//
// - error: a `layout:` that is neither the theme's nor Slidev's
// - error: a theme component without a required prop
// - warning: a slide frontmatter key, or a component attribute, one or two
//   letters off a prop of that layout / component ("did you mean")
// - warning: <PascalCase> that is no component the theme, Slidev or the deck has

/** Slidev's own layouts (a theme's of the same name replaces them) */
export const SLIDEV_LAYOUTS = new Set([
  'center', 'cover', 'default', 'end', 'error', 'fact', 'full', 'iframe', 'iframe-left', 'iframe-right',
  'image', 'image-left', 'image-right', 'intro', 'none', 'quote', 'section', 'statement', 'two-cols', 'two-cols-header',
])

/** Slidev's built-in components */
export const SLIDEV_COMPONENTS = new Set([
  'Arrow', 'AutoFitText', 'Link', 'LightOrDark', 'PoweredBySlidev', 'RenderWhen', 'SlideCurrentNo', 'SlidesTotal',
  'Toc', 'Transform', 'Tweet', 'VAfter', 'VClick', 'VClicks', 'VDrag', 'VDragArrow', 'VSwitch', 'Youtube', 'SlidevVideo',
  'Template', 'Teleport', 'Transition', 'TransitionGroup', 'KeepAlive', 'Suspense', 'Component',
])

/** Tags the theme's preparser expands before Vue sees them (setup/preparser.ts) */
const THEME_SYNTAX = new Set(['References'])

/** Attributes every component takes (passed through, or Vue's own) */
const ANY_ATTR = /^(class|style|id|key|ref|is|slot|role|title|tabindex|aria-.*|data-.*|v-.*|#.*|@.*)$/

const camel = s => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase())

/** Edit distance, capped (only small ones matter) */
export function distance(a, b, cap = 3) {
  if (Math.abs(a.length - b.length) > cap) return cap + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++)
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[b.length]
}

/** The closest name within 2 edits (case-insensitive), or '' */
export function nearMiss(name, names) {
  let best = ''
  let bestD = 3
  for (const n of names) {
    if (n === name) return ''
    const d = distance(name.toLowerCase(), n.toLowerCase())
    if (d < bestD) { best = n; bestD = d }
  }
  return bestD <= 2 && best.length > 3 ? best : ''
}

/** <Name attr="…" :prop="…" flag> tags outside code blocks */
export function componentTags(content) {
  const text = content.replace(/^(`{3,}|~{3,})[^]*?^\1/gm, '').replace(/`[^`\n]*`/g, '')
  const tags = []
  for (const m of text.matchAll(/<([A-Z][A-Za-z0-9]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>/g)) {
    const attrs = [...m[2].matchAll(/\s+([^\s=>/]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/g)]
      .map(a => a[1].replace(/^(:|v-bind:)/, ''))
    tags.push({ name: m[1], attrs })
  }
  return tags
}

const error = message => ({ level: 'error', message })
const warning = message => ({ level: 'warning', message })
/** " (did you mean …?)", or nothing without a near miss */
const didYouMean = (hint, show = h => h) => (hint ? ` (did you mean ${show(hint)}?)` : '')
const code = s => `\`${s}\``

/** A slide's `layout:` exists */
function* layoutExists({ frontmatter: { layout } }, { layouts }) {
  if (layout === undefined || layouts[layout] || SLIDEV_LAYOUTS.has(String(layout))) return
  const hint = nearMiss(String(layout), [...Object.keys(layouts), ...SLIDEV_LAYOUTS])
  yield error(`layout "${layout}" doesn't exist${didYouMean(hint, h => `"${h}"`)}`)
}

/** No frontmatter key is a slip of a prop of the slide's layout */
function* layoutProps({ frontmatter }, { layouts }) {
  const props = Object.keys(layouts[frontmatter.layout]?.props ?? {})
  for (const key of Object.keys(frontmatter)) {
    const hint = nearMiss(key, props)
    if (hint) yield warning(`\`${key}:\` isn't a prop of layout ${frontmatter.layout}${didYouMean(hint, code)}`)
  }
}

/** A <PascalCase> tag is a component of the theme, Slidev or the deck */
function* componentExists({ name }, { components, own }) {
  if ([SLIDEV_COMPONENTS, THEME_SYNTAX, own].some(known => known.has(name)) || components[name]) return
  const hint = nearMiss(name, Object.keys(components))
  yield warning(`<${name}> is no component of the theme or Slidev${didYouMean(hint, h => `<${h}>`)}`)
}

/** A theme component has its required props, and no attribute is a slip of one */
function* componentProps({ name, attrs }, { components }) {
  const props = components[name]?.props ?? {}
  const given = new Set(attrs.map(camel))
  for (const [prop, { required }] of Object.entries(props))
    if (required && !given.has(prop)) yield error(`<${name}> needs \`${prop}\``)
  for (const attr of attrs) {
    const hint = !ANY_ATTR.test(attr) && nearMiss(camel(attr), Object.keys(props))
    if (hint) yield warning(`<${name} ${attr}>: no such prop${didYouMean(hint, code)}`)
  }
}

const SLIDE_RULES = [layoutExists, layoutProps]
const TAG_RULES = [componentExists, componentProps]

/**
 * The problems in a deck, in its order. `own`: the deck's own component names
 * (components/ next to it).
 * @returns {{ no: number, level: string, message: string }[]}
 */
export function lintSlides(slides, { layouts = {}, components = {} }, own = new Set()) {
  const known = { layouts, components, own }
  const check = (rules, subject) => rules.flatMap(rule => [...rule(subject, known)])
  return slides.flatMap(({ no, frontmatter = {}, content = '' }) => [
    ...check(SLIDE_RULES, { frontmatter }),
    ...componentTags(content).flatMap(tag => check(TAG_RULES, tag)),
  ].map(problem => ({ no, ...problem })))
}
