/** Every fenced code block of a text that starts at the line's start */
export const FENCED = /^(`{3,}|~{3,})[^]*?^\1/gm

/** Walks lines in order: whether each one belongs to a fenced code block (the
 *  fences too). A longer fence holds shorter ones as text */
export function fenceWalker() {
  let fence = ''
  return (line: string) => {
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1]
    if (mark && (!fence || mark.startsWith(fence))) {
      fence = fence ? '' : mark
      return true
    }
    return fence !== ''
  }
}

/** Replaces each line outside code blocks by the lines `fn` gives, in place
 *  (a preparser's `lines` is Slidev's own array) */
export function replaceLines(lines: string[], fn: (line: string) => string[]) {
  const inCode = fenceWalker()
  const out = lines.flatMap(line => (inCode(line) ? [line] : fn(line)))
  lines.length = 0
  for (const line of out) lines.push(line)
}
