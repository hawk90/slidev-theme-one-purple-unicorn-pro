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
// out. AA: 4.5:1, or 3:1 for large text (24px, or 18.66px bold). Exit code 1 on a failure.

import path from 'node:path'
import { chromium } from 'playwright'
import { decks, flag, option, slideRange, themeRoot, VIEWPORT } from './lib/cli.mjs'
import { lowContrast, readTexts } from './lib/contrast.mjs'
import { prepareSlide, slideCount, startDevServer } from './lib/shots.mjs'

const deck = path.resolve(decks()[0] ?? path.join(themeRoot, 'example/slides.md'))
const modes = { both: ['dark', 'light'], dark: ['dark'], light: ['light'] }[option('mode', 'both')]
const high = flag('high')

const server = await startDevServer({ cwd: path.dirname(deck), file: path.basename(deck), port: 3990 + Math.floor(Math.random() * 9) })
const browser = await chromium.launch()
let failures = 0
try {
  const page = await browser.newPage({ viewport: VIEWPORT })
  const total = await slideCount(page, server.port)
  for (const scheme of modes) {
    for (const n of slideRange(option('pages'), total)) {
      await prepareSlide(page, server.port, n, { scheme })
      if (high) await page.evaluate(() => document.documentElement.classList.add('high-contrast'))
      for (const b of lowContrast(await page.evaluate(readTexts, n))) {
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
