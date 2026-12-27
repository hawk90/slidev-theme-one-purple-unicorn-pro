// Code from real source files by line range or by content (utils/snippets.ts):
//
//   <<< @/code/kernel.cu[9-15] {2|3}
//   <<< ./reduce.cu[/__global__/,/^}/] {lines:true}
//
// becomes a fenced block with those lines (dedented, titled "kernel.cu:9-15"
// unless the line gives its own [title]) and, when the file is in a git
// repository on GitHub, GitLab or Bitbucket, a "view source" link to them
// (`snippetLinks: false` in the headmatter turns the links off; the branch
// is the upstream's or the remote's default, or `snippetBranch:`). A path that
// doesn't resolve or a range that matches nothing shows as a warning on the
// slide. Slidev's own `<<<` (a whole file, a #region) is left alone.

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { definePreparserSetup } from '@slidev/types'
import type { SnippetRef } from '../utils/snippets'
import { replaceLines } from '../utils/fences'
import { blobUrl, dedent, parseSnippet, pickLines, snippetLang } from '../utils/snippets'
import type { BibEntry } from '../utils/bibtex'
import { parseBibtex } from '../utils/bibtex'
import { apply, collect } from '../utils/references'
import { newStructure, structureSlide } from '../utils/structure'
import { replaceMissingAssets } from '../utils/missing-assets'
import { layoutNeedsAlt, picturesWithoutAlt } from '../utils/alt-lint'
import type { DeckSlide } from '../utils/handout'

const git = (cwd: string, ...args: string[]) => {
  try { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() }
  catch { return '' }
}

interface Repo { top: string, remote: string, branch: string }

function readRepo(dir: string, snippetBranch: unknown): Repo | null {
  const top = git(dir, 'rev-parse', '--show-toplevel')
  const remote = top && git(dir, 'remote', 'get-url', 'origin')
  if (!remote) return null
  // the branch on the remote: this one's upstream, else the remote's
  // default (a local or worktree branch may not exist there);
  // `snippetBranch:` in the headmatter names one
  const remoteBranch = (ref: string) => ref.replace(/^[^/]+\//, '')
  const branch = String(snippetBranch ?? '')
    || remoteBranch(git(dir, 'rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'))
    || remoteBranch(git(dir, 'symbolic-ref', '--short', 'refs/remotes/origin/HEAD'))
    || 'main'
  return { top, remote, branch }
}

/** A snippet line as a fenced block (and a link to its source), or an error */
function snippetBlock(ref: SnippetRef, root: string, repoOf: (dir: string) => Repo | null): string[] | { error: string } {
  const file = path.resolve(root, ref.path.replace(/^@\//, ''))
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return { error: 'no such file' }
  // (a file's last newline ends its last line: no empty line after it)
  const source = fs.readFileSync(file, 'utf8').replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n')
  const picked = pickLines(source, ref.range)
  if ('error' in picked) return picked

  const { from, to } = picked
  const name = path.basename(file)
  const lang = snippetLang(ref.path, ref.rest)
  const rest = ref.rest.replace(new RegExp(`^${lang}(?=\\s|\\{|$)`), '').trim()
  const titled = /\[[^\]]*\]/.test(rest) ? rest : `[${name}:${from === to ? from : `${from}-${to}`}] ${rest}`
  const block = [`\`\`\`${lang} ${titled}`.trimEnd(), ...dedent(source.slice(from - 1, to)), '```']

  const repo = repoOf(path.dirname(file))
  const url = repo && blobUrl(repo, path.relative(repo.top, file).split(path.sep).join('/'), picked)
  if (!url) return block
  const place = from === to ? `L${from}` : `L${from}-L${to}`
  return [...block, '', `<a class="snippet-source" href="${url}" target="_blank" rel="noopener">${name}#${place} ↗</a>`]
}

export default definePreparserSetup(({ filepath, headmatter }) => {
  const root = path.dirname(filepath)
  const repos = new Map<string, Repo | null>()
  const repoOf = (dir: string) => {
    if (headmatter.snippetLinks === false) return null
    if (!repos.has(dir)) repos.set(dir, readRepo(dir, headmatter.snippetBranch))
    return repos.get(dir)!
  }
  let structure = newStructure()
  // shared with vite.config.ts in the same process (they load as different modules)
  const deck: { slides: DeckSlide[], headmatter: Record<string, any> } = ((globalThis as any).__onePurpleUnicornDeck ??= { slides: [], headmatter: {} })
  let altSlide = 0

  return [{
    name: 'one-purple-unicorn:snippet-ranges',
    transformRawLines(lines) {
      replaceLines(lines, (line) => {
        const ref = parseSnippet(line)
        if (!ref) return [line]
        const block = snippetBlock(ref, root, repoOf)
        if (!('error' in block)) return block
        console.warn(`[theme] snippet ${ref.path}[${ref.range}]: ${block.error}`)
        return [`> ⚠ \`${ref.path}[${ref.range}]\`: ${block.error}`]
      })
    },
  }, {
    // Citations and numbered labels (utils/references.ts): `bibliography:
    // refs.bib` (or a list) in the headmatter, [@key] in the text, and
    // <References /> where the list goes
    name: 'one-purple-unicorn:references',
    transformRawLines(lines) {
      const files = [headmatter.bibliography].flat().filter(Boolean).map(String)
      const bib = new Map<string, BibEntry>()
      for (const f of files) {
        const file = path.resolve(root, f.replace(/^@\//, ''))
        if (!fs.existsSync(file)) { console.warn(`[theme] bibliography ${f}: no such file`); continue }
        for (const e of parseBibtex(fs.readFileSync(file, 'utf8'))) bib.set(e.key, e)
      }
      const numbered = collect(lines, k => bib.has(k))
      if (!numbered.cites.length && !numbered.labels.size && !lines.some(l => /<References\b/.test(l))) return
      apply(lines, numbered, bib, w => console.warn(`[theme] reference: ${w}`))
    },
  }, {
    // Missing local pictures become a placeholder naming the path, instead
    // of a slide that fails to compile (utils/missing-assets.ts)
    name: 'one-purple-unicorn:missing-assets',
    transformRawLines(lines) {
      const exists = (src: string) => {
        const rel = decodeURI(src)
        if (rel.startsWith('/')) return fs.existsSync(path.join(root, 'public', rel)) || fs.existsSync(path.join(root, rel))
        return fs.existsSync(path.resolve(root, rel))
      }
      for (const src of replaceMissingAssets(lines, exists)) console.warn(`[theme] missing asset: ${src} (a placeholder shows on the slide)`)
    },
  }, {
    // Pictures without alt text: a warning each (utils/alt-lint.ts);
    // `altLint: false` turns it off
    name: 'one-purple-unicorn:alt-lint',
    transformRawLines() { altSlide = 0 },
    async transformSlide(content, frontmatter) {
      altSlide++
      if (headmatter.altLint === false || headmatter.altLint === 'false') return undefined
      for (const src of picturesWithoutAlt(content)) console.warn(`[theme] slide ${altSlide}: ${src} has no alt text (alt="" if it is decoration)`)
      if (layoutNeedsAlt(frontmatter)) console.warn(`[theme] slide ${altSlide}: layout ${frontmatter.layout} has no \`alt:\` for its picture (alt: "" if it is decoration)`)
      return undefined
    },
  }, {
    // Sections, transitions and continued titles (utils/structure.ts), with
    // `structure: true` (or `structure: { transitions: false }`)
    name: 'one-purple-unicorn:structure',
    transformRawLines() { structure = newStructure() }, // runs before the slides are cut: one parse, one walk
    async transformSlide(content, frontmatter) {
      const opt = headmatter.structure
      if (!opt || opt === 'false') return undefined
      return structureSlide(structure, content, frontmatter, !(typeof opt === 'object' && 'transitions' in opt && opt.transitions === false))
    },
  }, {
    // Last: the slides as they end up, for the handout and llms.txt that
    // `slidev build` writes (vite.config.ts, utils/handout.ts)
    name: 'one-purple-unicorn:handout',
    transformRawLines() {
      deck.slides = []
      deck.headmatter = headmatter
    },
    async transformSlide(content, frontmatter) {
      const title = typeof frontmatter.title === 'string' ? frontmatter.title : /^#\s+(.+)$/m.exec(content)?.[1] ?? ''
      deck.slides.push({ no: deck.slides.length + 1, title, content, note: '', hidden: !!(frontmatter.hide || frontmatter.disabled) })
      return undefined
    },
    async transformNote(note) {
      const last = deck.slides.at(-1)
      if (last && note) last.note = note
      return undefined
    },
  }]
})
