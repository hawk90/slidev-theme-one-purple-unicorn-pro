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
import { FREEZE, slideCount, startDevServer } from './lib/shots.mjs'
import { compile, goTo, keepTo, onItsOwn, PAGES, ready, watchRest } from './lib/walk.mjs'

const deck = path.resolve(decks()[0] ?? path.join(themeRoot, 'example/slides.md'))
const modes = { both: ['dark', 'light'], dark: ['dark'], light: ['light'] }[option('mode', 'both')]
const high = flag('high')

const server = await startDevServer({ cwd: path.dirname(deck), file: path.basename(deck), port: 3990 + Math.floor(Math.random() * 9) })
const browser = await chromium.launch()
const failing = []
try {
  const counter = await browser.newPage()
  const total = await slideCount(counter, server.port)
  await counter.close()
  const url = `http://localhost:${server.port}`
  await compile(url, total)

  const numbers = slideRange(option('pages'), total)
  const walks = Math.min(numbers.length, Math.floor(PAGES / modes.length))
  await Promise.all(modes.flatMap(scheme => Array.from({ length: walks }, (_, k) =>
    check(scheme, numbers.slice(Math.floor(k * numbers.length / walks), Math.floor((k + 1) * numbers.length / walks))))))

  async function check(scheme, slides) {
    const context = await browser.newContext({ viewport: VIEWPORT, colorScheme: scheme, reducedMotion: 'reduce' })
    const page = await context.newPage()
    await onItsOwn(page)
    const rested = watchRest(page)
    await page.goto(`${url}/${slides[0]}`)
    await keepTo(page, slides)
    await ready(page, slides[0])
    await page.evaluate(([dark, high]) => {
      document.documentElement.classList.toggle('dark', dark)
      document.documentElement.classList.toggle('high-contrast', high)
    }, [scheme === 'dark', high])
    await page.addStyleTag({ content: FREEZE })
    for (const n of slides) {
      await goTo(page, n)
      await ready(page, n)
      await rested(n)
      for (const b of lowContrast(await page.evaluate(readTexts, n))) failing.push({ scheme, n, line: `${scheme}${high ? ' high' : ''} slide ${n}: ${b.ratio}:1 < ${b.need} "${b.text}" ${b.fg} on ${b.bg}` })
    }
    await context.close()
  }
}
finally {
  await browser.close()
  server.stop()
}
for (const { line } of failing.sort((a, b) => a.scheme.localeCompare(b.scheme) || a.n - b.n)) console.log(line)
console.log(failing.length ? `[check:contrast] ${failing.length} failing text runs` : '[check:contrast] ok')
process.exit(failing.length ? 1 : 0)
