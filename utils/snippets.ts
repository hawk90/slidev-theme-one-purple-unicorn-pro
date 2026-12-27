// Code from real source files by line range or by content (setup/preparser.ts):
//
//   <<< @/code/kernel.cu[9-15] {2|3}
//   <<< ./reduce.cu[/__global__/,/^}/] {lines:true}
//
// Slidev's own `<<<` takes a whole file or a #region; this adds the part in
// [brackets], so the example files need no region markers and stay
// compilable.

const SNIPPET = /^<<<\s+(\S+?)\[([^\]]+)\](.*)$/

export interface SnippetRef {
  path: string
  /** the bracket's text: 9-15, 9-, 9, or /start/,/end/ */
  range: string
  /** what followed: a language, highlight {…}, options */
  rest: string
}

export function parseSnippet(line: string): SnippetRef | null {
  const m = SNIPPET.exec(line.trim())
  return m ? { path: m[1], range: m[2].trim(), rest: m[3].trim() } : null
}

const anchor = (s: string) => {
  const m = /^\/(.+)\/([a-z]*)$/.exec(s.trim())
  return m ? new RegExp(m[1], m[2]) : null
}

interface Lines { from: number, to: number }

/** `9-15`, `9-` (to the end) or `9` */
function pickNumbers([, first, last]: RegExpExecArray, range: string, count: number): Lines | { error: string } {
  const from = Number(first)
  const to = last === undefined ? from : last === '' ? count : Number(last)
  if (from < 1 || from > count || to < from) return { error: `lines ${range}: the file has ${count}` }
  return { from, to: Math.min(to, count) }
}

function pickAnchors(range: string, lines: string[]): Lines | { error: string } {
  const [a, b] = range.split(/\s*,\s*(?=\/)/)
  const start = anchor(a)
  const end = b === undefined ? null : anchor(b)
  if (!start || (b !== undefined && !end)) return { error: `"${range}" is not a line range or /anchor/,/anchor/` }
  const from = lines.findIndex(l => start.test(l)) + 1
  if (!from) return { error: `no line matches ${a}` }
  if (!end) return { from, to: lines.length }
  const to = lines.findIndex((l, i) => i >= from && end.test(l)) + 1
  return to ? { from, to } : { error: `no line after line ${from} matches ${b}` }
}

/**
 * The lines a range picks (1-based, inclusive), or an error. `9-15`, `9-`
 * (to the end), `9`; `/start/,/end/`: from the first line matching start to
 * the first line after it matching end (both included); `/start/` alone: to
 * the end of the file.
 */
export function pickLines(lines: string[], range: string): Lines | { error: string } {
  const numbers = /^(\d+)\s*(?:-\s*(\d*))?$/.exec(range)
  return numbers ? pickNumbers(numbers, range, lines.length) : pickAnchors(range, lines)
}

/** Drop the indent the lines share */
export function dedent(lines: string[]): string[] {
  const indents = lines.filter(l => l.trim()).map(l => /^[ \t]*/.exec(l)![0].length)
  const cut = indents.length ? Math.min(...indents) : 0
  return lines.map(l => l.slice(cut))
}

const REMOTE = /^(?:https?:\/\/(?:[^@/]+@)?|git@|ssh:\/\/git@)([^/:]+)[/:]([^/]+\/[^/]+?)(?:\.git)?\/?$/

const hashOf = ({ from, to }: Lines) => (from === to ? `L${from}` : `L${from}-L${to}`)
/** Each forge's path to a file, and its anchor for lines */
const FORGES: Record<string, { path: string, hash: (lines: Lines) => string }> = {
  github: { path: 'blob', hash: hashOf },
  gitlab: { path: '-/blob', hash: hashOf },
  bitbucket: { path: 'src', hash: ({ from, to }) => `lines-${from}:${to}` },
}

/**
 * A browser link to lines of a file in its repository: GitHub, GitLab and
 * Bitbucket remotes (ssh or https). Null for other hosts.
 */
export function blobUrl(repo: { remote: string, branch: string }, file: string, lines: Lines): string | null {
  const [, host, name] = REMOTE.exec(repo.remote.trim()) ?? []
  const forge = Object.keys(FORGES).find(f => host?.includes(f))
  if (!forge) return null
  const { path, hash } = FORGES[forge]
  return `https://${host}/${name}/${path}/${encodeURIComponent(repo.branch)}/${file.split('/').map(encodeURIComponent).join('/')}#${hash(lines)}`
}

const LANGS: Record<string, string> = { cu: 'cuda', cuh: 'cuda', h: 'cpp', hpp: 'cpp', cc: 'cpp', py: 'python', rs: 'rust', js: 'js', ts: 'ts', md: 'md', sh: 'bash' }

/** The fence's language: the one given after the snippet, else the extension's */
export function snippetLang(path: string, rest: string): string {
  const given = /^([\w+-]+)(?=\s|\{|$)/.exec(rest)?.[1]
  if (given) return given
  const ext = /\.(\w+)$/.exec(path)?.[1] ?? ''
  return LANGS[ext] ?? ext
}
