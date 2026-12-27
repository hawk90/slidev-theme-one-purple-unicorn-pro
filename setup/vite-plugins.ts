// `slidev build` writes the deck's llms.txt and handout.html next to it
// (utils/handout.ts). `handout: false` in the headmatter turns both off.

import { createRequire } from 'node:module'
import path from 'node:path'
import type { ResolvedSlidevOptions } from '@slidev/types'
import { defineVitePluginsSetup } from '@slidev/types'
import type { Plugin } from 'vite'
import { isOff } from '../utils/frontmatter'
import { people } from '../utils/talk-info'
import { deckText, handoutHtml } from '../utils/handout'

const text = (v: unknown) => typeof v === 'string' ? v : undefined

function handout({ data }: ResolvedSlidevOptions): Plugin {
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
      const hm = data.headmatter as Record<string, any>
      if (isOff(hm.handout)) return
      // as they are shown: of every file, in order, without the hidden ones
      const slides = data.slides.map((s, i) => ({ no: i + 1, title: s.title ?? '', content: s.content, note: s.note ?? '' }))
      const info = {
        title: String(hm.title ?? slides[0]?.title ?? 'Slides'),
        author: people(hm).map(p => p.name).join(', '),
        event: text(hm.event),
        date: hm.date ? String(hm.date) : undefined,
        url: text(hm.seoMeta?.ogUrl),
      }
      this.emitFile({ type: 'asset', fileName: 'llms.txt', source: deckText(slides, info) })
      // the deck's own markdown-it (Slidev's dependency)
      try {
        const require = createRequire(path.join(root, 'package.json'))
        const MarkdownIt = (await import(require.resolve('markdown-it'))).default
        const md = new MarkdownIt({ html: false, linkify: true })
        this.emitFile({ type: 'asset', fileName: 'handout.html', source: handoutHtml(slides, info, s => md.render(s), base) })
      }
      catch (e) {
        this.warn(`[theme] handout.html skipped: markdown-it not found (${(e as Error).message})`)
      }
    },
  }
}

export default defineVitePluginsSetup(options => [handout(options)])
