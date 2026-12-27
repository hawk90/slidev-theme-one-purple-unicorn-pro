#!/usr/bin/env node
// WCAG AA text contrast, slide by slide, in dark and light (with --high,
// in the high-contrast mode: it must pass too).
//
//   node scripts/check-contrast.mjs [deck.md] [--pages 1-40] [--mode dark|light|both] [--high]
//
// Starts a dev server for the deck (default: example/slides.md), and on each
// slide measures every piece of text against the background it is composited
// on: the colors of the boxes behind it, blended up to the slide's own
// background. Text on a picture or a gradient, and gradient-filled text (the
// titles), can't be read from styles and is skipped, as is text over a box
// filled by its ::before / ::after; a gradient behind text counts as each of
// its colors (the worst wins).
// Text dimmed on purpose (opacity below 0.75: v-click, dim-prior) is left
// out. AA: 4.5:1,
// or 3:1 for large text (24px, or 18.66px bold). Exit code 1 on a failure.

import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { prepareSlide, slideCount, startDevServer } from './lib/shots.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def }
const deck = path.resolve(args.find(a => a.endsWith('.md')) ?? path.join(root, 'example/slides.md'))
const modes = { both: ['dark', 'light'], dark: ['dark'], light: ['light'] }[opt('mode', 'both')]
const high = args.includes('--high')
const [from, to] = (opt('pages', '') || '').split('-').map(Number)

const server = await startDevServer({ cwd: path.dirname(deck), file: path.basename(deck), port: 3990 + Math.floor(Math.random() * 9) })
const browser = await chromium.launch()
let failures = 0
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const total = await slideCount(page, server.port)
  for (const scheme of modes) {
    for (let n = from || 1; n <= (to || total); n++) {
      await prepareSlide(page, server.port, n, { scheme })
      if (high) await page.evaluate(() => document.documentElement.classList.add('high-contrast'))
      const bad = await page.evaluate(measure, { no: n, aa: 4.5, large: 3 })
      for (const b of bad) {
        failures++
        console.log(`${scheme}${high ? ' high' : ''} slide ${n}: ${b.ratio}:1 < ${b.need} "${b.text}" ${b.fg} on ${b.bg}`)
      }
    }
  }
}
finally {
  await browser.close()
  server.stop()
}
console.log(failures ? `[check:contrast] ${failures} failing text runs` : '[check:contrast] ok')
process.exit(failures ? 1 : 0)

// In the page: text runs on slide `no` below the contrast they need
function measure({ no, aa, large }) {
  // rgb() / rgba(), and color(srgb …), which is what color-mix() computes to
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/)
    if (m) {
      const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number)
      return { r, g, b, a }
    }
    const s = c.match(/color\(srgb ([^)]+)\)/)
    if (!s) return null
    const [r, g, b, a = 1] = s[1].split(/[\s/]+/).filter(Boolean).map(Number)
    return { r: r * 255, g: g * 255, b: b * 255, a }
  }
  const over = (top, under) => ({ // top blended over an opaque `under`
    r: top.r * top.a + under.r * (1 - top.a),
    g: top.g * top.a + under.g * (1 - top.a),
    b: top.b * top.a + under.b * (1 - top.a),
    a: 1,
  })
  const lum = ({ r, g, b }) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }
  const hex = c => `#${[c.r, c.g, c.b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`

  const isOpaque = c => c.a > 0.99

  // The slide's own background, the base everything blends onto
  function baseOf(el) {
    if (!el) return { r: 255, g: 255, b: 255, a: 1 }
    const c = parse(getComputedStyle(el).backgroundColor)
    return c && isOpaque(c) ? c : baseOf(el.parentElement)
  }

  // A ::before / ::after covering the box (a gradient border, a fill drawn
  // under the text). Small ones (a window's dots, a hover underline) don't matter
  function hasCover(el) {
    const box = el.getBoundingClientRect()
    return ['::before', '::after'].map(which => getComputedStyle(el, which)).some((ps) => {
      if (ps.content === 'none' || ps.content === 'normal') return false
      const painted = (parse(ps.backgroundColor)?.a ?? 0) > 0 || ps.backgroundImage !== 'none'
      return painted && Number.parseFloat(ps.width) >= box.width * 0.8 && Number.parseFloat(ps.height) >= box.height * 0.8
    })
  }

  // Whether what an element puts behind its text can't be told from styles:
  // gradient-filled text, a picture, a covering pseudo-element, or backgrounds
  // clipped differently (a gradient border: a fill on the padding box over a
  // gradient on the border box)
  const isUnreadable = (el, s) =>
    s.backgroundClip === 'text' || s.webkitBackgroundClip === 'text'
    || (s.backgroundImage !== 'none' && (s.backgroundClip.includes(',') || s.backgroundImage.includes('url(')))
    || hasCover(el)

  // The colors an element paints: its gradient's stops (the worst one decides)
  // or its background color
  function paintOf(s) {
    const stops = (s.backgroundImage.match(/rgba?\([^)]+\)|color\(srgb [^)]+\)/g) ?? []).map(parse).filter(Boolean)
    if (stops.length) return stops
    const c = parse(s.backgroundColor)
    return c && c.a > 0 ? [c] : []
  }

  // What is behind a text, front to back (each layer a list of colors), and
  // its opacity down the tree; null when it can't be read
  function behind(el, slide) {
    const layers = []
    let opacity = 1
    let covered = false
    for (let e = el; e && e !== slide.parentElement && !covered; e = e.parentElement) {
      const s = getComputedStyle(e)
      if (isUnreadable(e, s)) return null
      opacity *= Number(s.opacity)
      const paint = paintOf(s)
      if (paint.length) layers.push(paint)
      covered = paint.length > 0 && paint.every(isOpaque)
    }
    return { layers, opacity }
  }

  const contrast = (a, b) => {
    const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x)
    return (l1 + 0.05) / (l2 + 0.05)
  }

  // The lowest contrast over every combination of the layers' colors
  function worst(color, layers, base) {
    const bgs = layers.reduceRight((unders, layer) => unders.flatMap(under => layer.map(c => over(c, under))), [base])
    return bgs.map((bg) => {
      const fg = over(color, bg)
      return { fg, bg, ratio: contrast(fg, bg) }
    }).reduce((low, next) => (next.ratio < low.ratio ? next : low))
  }

  const neededFor = (cs) => {
    const size = Number.parseFloat(cs.fontSize)
    return size >= 24 || (Number(cs.fontWeight) >= 700 && size >= 18.66) ? large : aa
  }

  // The slide's texts: the first node of each element
  function texts(slide) {
    const found = new Map()
    const walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const { parentElement: el, data } = walker.currentNode
      if (data.trim() && !found.has(el)) found.set(el, data.trim())
    }
    return [...found].filter(([el]) => !el.closest('svg, canvas, iframe, .katex, .slidev-code-wrapper pre, .print-only, [aria-hidden="true"]'))
  }

  const slide = document.querySelector(`[data-slidev-no="${no}"]`)
  // a parallax picture shows through the slide: what's behind can't be read
  if (!slide || document.querySelector('.deck-parallax')) return []
  const base = baseOf(slide)
  // pictures, and diagrams drawn in SVG (a pyramid's steps): what text over them sits on can't be read
  const pictures = [...slide.querySelectorAll('img, video, canvas, iframe, svg')]
    .filter(p => !p.closest('.slide-chrome')).map(p => p.getBoundingClientRect()).filter(r => r.width > 8 && r.height > 8)
  const overPicture = r => pictures.some(p => p.left < r.right && p.right > r.left && p.top < r.bottom && p.bottom > r.top)

  return texts(slide).flatMap(([el, text]) => {
    const rect = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    if (rect.width < 1 || rect.height < 1 || cs.visibility !== 'visible' || overPicture(rect)) return []
    const under = behind(el, slide)
    const color = parse(cs.color)
    // dimmed on purpose (v-click, dim-prior, a stack's other layers)
    if (!under || under.opacity < 0.75 || !color?.a) return []
    const { ratio, fg, bg } = worst({ ...color, a: color.a * under.opacity }, under.layers, base)
    const need = neededFor(cs)
    return ratio + 0.005 < need ? [{ ratio: ratio.toFixed(2), need, text: text.slice(0, 40), fg: hex(fg), bg: hex(bg) }] : []
  })
}
