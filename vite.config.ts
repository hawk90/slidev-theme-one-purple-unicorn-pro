// The theme's Vite config, merged into the deck's by Slidev (the handout is in
// setup/vite-plugins.ts).

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import type { Plugin } from 'vite'
import { defineConfig } from 'vite'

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
  plugins: [lazyDeps()],
})
