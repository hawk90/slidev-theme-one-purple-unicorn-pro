// Shell sessions in code blocks: in a bash/sh/zsh/console… block with at
// least one prompt line (`$ cmd`, `❯ cmd`…), the other lines are output and get the
// `line-output` class (muted, styles/code-theme.css), instead of being
// highlighted as commands.
//
//   ```bash [zsh]
//   $ ./kernel
//   Result: 42
//   ```

import type { ShikiTransformer } from 'shiki'
import type { Element } from './hast'
import { textOf } from './hast.ts' // .ts: node --test loads this file directly

const SHELLS = new Set(['bash', 'sh', 'shell', 'shellscript', 'zsh', 'fish', 'console', 'shellsession'])
// `$ cmd`, zsh's `% cmd`, or a themed prompt ending in ❯ / ➜ (starship,
// powerlevel10k, oh-my-zsh: `~/app  main ❯ cmd`). A prompt starts at the
// line's start: indented `  ➜  Local: …` (Vite) or ` ❯ a.test.ts` (Vitest)
// is output. A block whose first prompt is `$ ` or `% ` has only those, so
// output such as `built ❯ done` there is output. Not recognized: root `#`
// (a comment), `>>>`, `PS C:\>`.
const PLAIN = /^[$%❯➜](\s|$)/
const THEMED = /^[$%❯➜](\s|$)|^\S.*\s[❯➜](\s|$)/
// A command goes on in the next line after a trailing `\`, `|`, `&&`, `||`,
// or inside `for … do … done`, `if … fi`, `case … esac`, `{ … }` and
// heredocs (`<<EOF` … `EOF`, not a `<<<` here-string or `$((a << b))`), and
// in an open quote; the shell shows `> ` there (PS2)
const CONTINUES = /(\\|\||&&|\|\||\{|\()\s*$/
// Keywords where a command starts (not in `git log --grep=for`), after
// quoted strings and comments are dropped
const OPENS = /(?:^|[;&|(]|\b(?:do|then|else))\s*(?:if|for|while|until|case)\b|\{$/g
const CLOSES = /(?:^|[;&|])\s*(?:fi|done|esac|\})(?=[\s;&|)]|$)/g
const bare = (body: string) => body.replace(/(["'])(?:\\.|(?!\1)[^\\])*\1/g, 's').replace(/(^|\s)#.*$/, '').trim()
const HEREDOC = /(?<!<)<<-?\s*(['"]?)([A-Za-z_]\w*)\1/

const count = (text: string, re: RegExp) => text.match(re)?.length ?? 0
/** A continuation line without the shell's `> ` */
const input = (text: string) => text.replace(/^>\s?/, '')

/** Follows a shell session line by line, to tell what was typed from output */
class ShellSession {
  private readonly prompt: RegExp
  private inCommand = false
  private open = false // the last command line goes on
  private depth = 0 // open for/if/case/{ blocks
  private quote = '' // the quote left open at the end of the last line
  private heredoc = '' // the end word while in a heredoc

  constructor(prompt: RegExp) { this.prompt = prompt }

  /** Whether the next line is part of a command */
  next(text: string) {
    this.inCommand = this.read(text)
    return this.inCommand
  }

  private read(text: string) {
    if (this.heredoc) {
      // its input, then its end word: part of the command
      if (input(text).trim() === this.heredoc) this.heredoc = ''
      return true
    }
    const prompt = text.match(this.prompt)?.[0]
    if (prompt !== undefined) {
      this.depth = 0
      this.quote = ''
      this.readCommand(text.slice(prompt.length))
      return true
    }
    const goesOn = this.inCommand && (this.open || this.depth > 0 || this.quote !== '')
    if (goesOn) this.readCommand(input(text))
    return goesOn
  }

  private readCommand(line: string) {
    const raw = this.afterQuote(line)
    if (raw === null) return
    const body = this.untilOpenQuote(bare(raw))
    this.depth = Math.max(0, this.depth + count(body, OPENS) - count(body, CLOSES))
    this.heredoc = raw.replace(/\$\(\([^)]*\)\)/g, '').match(HEREDOC)?.[2] ?? ''
    this.open = CONTINUES.test(body)
  }

  /** What follows an open quote's end; null when it doesn't end here */
  private afterQuote(line: string) {
    if (!this.quote) return line
    const end = line.indexOf(this.quote)
    if (end < 0) return null
    this.quote = ''
    return line.slice(end + 1)
  }

  private untilOpenQuote(body: string) {
    const left = body.search(/["']/)
    if (left < 0) return body
    this.quote = body[left]
    return body.slice(0, left)
  }
}

/**
 * Which lines of a shell block are output (true) rather than commands, from
 * their text; null when no line is a prompt (then the block is left alone).
 * A command is a prompt line and its continuations: an open for/if/case/{
 * block, a trailing \\ | && ||, an open quote, a heredoc up to its end word.
 */
export function outputLines(texts: string[]): boolean[] | null {
  const first = texts.find(t => THEMED.test(t))
  if (first === undefined) return null
  const session = new ShellSession(/^[$%](\s|$)/.test(first) ? PLAIN : THEMED)
  return texts.map(text => !session.next(text) && text.trim() !== '')
}

export function terminalTransformer(): ShikiTransformer {
  return {
    name: 'terminal-output',
    pre(node) {
      if (!SHELLS.has(this.options.lang)) return
      const code = node.children.find((c): c is Element => c.type === 'element' && c.tagName === 'code')
      if (!code) return
      const lines = code.children.filter((c): c is Element => c.type === 'element')
      const output = outputLines(lines.map(textOf))
      output?.forEach((isOutput, i) => { if (isOutput) this.addClassToHast(lines[i], 'line-output') })
    },
  }
}
