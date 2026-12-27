// The theme's Vite config, merged into the deck's by Slidev: `slidev build`
// writes the deck's llms.txt and handout.html next to it (utils/handout.ts),
// from the slides the preparser collected (setup/preparser.ts).
// `handout: false` in the headmatter turns it off.

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import type { Plugin } from 'vite'
import { defineConfig } from 'vite'
import { deckText, handoutHtml } from './utils/handout'
import { isOff } from './utils/frontmatter.ts'
import type { DeckSlide } from './utils/handout'

function handout(): Plugin {
  let root = process.cwd()
  let base = '/'
  return {
    name: 'one-purple-unicorn:handout',
    apply: 'build',
    configResolved(config) {
      root = config.root
      base = config.base
    },
    async generateBundle() {
      const deck = (globalThis as any).__onePurpleUnicornDeck as { slides: DeckSlide[], headmatter: Record<string, any> } | undefined
      if (!deck?.slides.length) return
      const hm = deck.headmatter ?? {}
      if (isOff(hm.handout)) return
      const info = {
        title: String(hm.title ?? deck.slides[0]?.title ?? 'Slides'),
        author: typeof hm.author === 'string' ? hm.author : undefined,
        event: typeof hm.event === 'string' ? hm.event : undefined,
        date: hm.date ? String(hm.date) : undefined,
        url: typeof hm.seoMeta?.ogUrl === 'string' ? hm.seoMeta.ogUrl : undefined,
      }
      this.emitFile({ type: 'asset', fileName: 'llms.txt', source: deckText(deck.slides, info) })
      // the deck's own markdown-it (Slidev's dependency)
      try {
        const require = createRequire(path.join(root, 'package.json'))
        const MarkdownIt = (await import(require.resolve('markdown-it'))).default
        const md = new MarkdownIt({ html: false, linkify: true })
        this.emitFile({ type: 'asset', fileName: 'handout.html', source: handoutHtml(deck.slides, info, s => md.render(s), base) })
      }
      catch (e) {
        this.warn(`[theme] handout.html skipped: markdown-it not found (${(e as Error).message})`)
      }
    },
  }
}

// What the components load when first needed. Vite would find these out only
// then, and reload the page in the middle of the talk (dev, first run).
const LAZY = ['katex', 'echarts']

function lazyDeps(): Plugin {
  return {
    name: 'one-purple-unicorn:lazy-deps',
    apply: 'serve',
    config(config) {
      const { name } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
      const from = (file: string | URL) => (dep: string) => {
        try { return Boolean(createRequire(file).resolve(dep)) }
        catch { return false }
      }
      const inDeck = from(path.join(path.resolve(config.root ?? process.cwd()), 'package.json'))
      const inTheme = from(import.meta.url)
      // echarts is optional: left out when it isn't installed
      const include = LAZY.flatMap(dep => (inDeck(dep) ? [dep] : inDeck(`${name}/package.json`) && inTheme(dep) ? [`${name} > ${dep}`] : []))
      return { optimizeDeps: { include } }
    },
  }
}

export default defineConfig({
  plugins: [handout(), lazyDeps()],
})
