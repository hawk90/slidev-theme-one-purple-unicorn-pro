// The areas of `layout: bento`: a picture of the grid in words, one line a
// row, each word a cell (and the name of its slot).

export interface Bento { areas: string, columns: number, rows: number, /** what is wrong with it, for the console */ warning?: string }

const isWhole = (cells: [number, number][]) => {
  const rows = cells.map(c => c[0])
  const columns = cells.map(c => c[1])
  const size = (v: number[]) => Math.max(...v) - Math.min(...v) + 1
  return size(rows) * size(columns) === cells.length
}

/** Without `areas`: the slots side by side, three to a row, the last ones wider to fill it */
function evenly(slots: string[]): string[][] {
  const columns = Math.min(3, slots.length)
  const rows: string[][] = []
  for (let i = 0; i < slots.length; i += columns) rows.push(slots.slice(i, i + columns))
  const wide = columns * Math.max(1, (rows.at(-1)?.length ?? 1))
  return rows.map(row => Array.from({ length: wide }, (_, i) => row[Math.floor(i * row.length / wide)]))
}

/** A cell's name in the grid: any word can be one (`1st`, `auto`) */
export const areaOf = (name: string) => `cell-${name.replace(/[^\p{L}\p{N}_-]/gu, '_')}`

const isGap = (name: string) => /^\.+$/.test(name)

export function bentoOf(areas: unknown, slots: string[]): Bento {
  const lines = (Array.isArray(areas) ? areas : typeof areas === 'string' ? areas.trim().split('\n') : [])
    .map(line => String(line).trim().split(/\s+/).filter(Boolean)).filter(line => line.length)
  let rows = lines.length ? lines : evenly(slots)
  let warning: string | undefined
  const places = new Map<string, [number, number][]>()
  rows.forEach((row, r) => row.forEach((name, c) => places.set(name, [...places.get(name) ?? [], [r, c]])))
  const uneven = rows.some(row => row.length !== rows[0].length)
  const broken = [...places].filter(([name, cells]) => !isGap(name) && !isWhole(cells)).map(([name]) => name)
  if (uneven) warning = 'areas: every row needs as many words as the first'
  else if (broken.length) warning = `areas: ${broken.join(', ')} must be a rectangle, in one piece`
  if (warning) rows = evenly(slots)
  else {
    const missing = slots.filter(slot => !places.has(slot))
    const empty = [...places.keys()].filter(name => !/^\.+$/.test(name) && !slots.includes(name))
    if (missing.length) {
      warning = `areas: no place for ${missing.map(s => `::${s}::`).join(', ')}`
      rows = [...rows, ...missing.map(slot => rows[0].map(() => slot))]
    }
    else if (empty.length) {
      warning = `areas: ${empty.join(', ')} has no ::slot::`
    }
  }
  return { areas: rows.map(row => `"${row.map(name => isGap(name) ? name : areaOf(name)).join(' ')}"`).join(' '), columns: rows[0]?.length ?? 1, rows: rows.length, warning }
}
