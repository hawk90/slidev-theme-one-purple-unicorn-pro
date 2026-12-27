// QR code encoder (byte mode), so <QRCode> works offline and without sending
// the URL to a QR service. A port of Project Nayuki's QR Code generator
// (MIT, https://www.nayuki.io/page/qr-code-generator-library), trimmed to what
// the component needs: UTF-8 byte mode, versions 1-40, automatic mask choice.

export type Ecc = 'L' | 'M' | 'Q' | 'H'

const ECC_ORDER: Ecc[] = ['L', 'M', 'Q', 'H']
const FORMAT_BITS: Record<Ecc, number> = { L: 1, M: 0, Q: 3, H: 2 }

// Indexed [ecc][version]; index 0 is unused
const ECC_CODEWORDS_PER_BLOCK: Record<Ecc, number[]> = {
  L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  Q: [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  H: [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
}
const NUM_ERROR_CORRECTION_BLOCKS: Record<Ecc, number[]> = {
  L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  Q: [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  H: [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
}

// Bits available for data and ECC in a symbol of this version
function numRawDataModules(ver: number) {
  let result = (16 * ver + 128) * ver + 64
  if (ver >= 2) {
    const numAlign = Math.floor(ver / 7) + 2
    result -= (25 * numAlign - 10) * numAlign - 55
    if (ver >= 7) result -= 36
  }
  return result
}

const numDataCodewords = (ver: number, ecc: Ecc) =>
  Math.floor(numRawDataModules(ver) / 8) - ECC_CODEWORDS_PER_BLOCK[ecc][ver] * NUM_ERROR_CORRECTION_BLOCKS[ecc][ver]

// Byte-mode segment length: 4-bit mode, character count, 8 bits per byte
const segmentBits = (ver: number, bytes: number) => 4 + (ver <= 9 ? 8 : 16) + bytes * 8

// GF(2^8) modulo x^8 + x^4 + x^3 + x^2 + 1 through log/antilog tables, for
// Reed-Solomon ECC (EXP is doubled so a sum of two logs needs no modulo)
const EXP = new Uint8Array(512)
const LOG = new Uint8Array(256)
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x
  LOG[x] = i
  x = (x << 1) ^ (x & 0x80 ? 0x11D : 0)
}
const gfMultiply = (x: number, y: number) => (x && y ? EXP[LOG[x] + LOG[y]] : 0)

// The generator polynomial of each degree, built once
const divisors = new Map<number, Uint8Array>()
function rsDivisor(degree: number) {
  let result = divisors.get(degree)
  if (result) return result
  result = new Uint8Array(degree)
  result[degree - 1] = 1
  for (let i = 0, root = 1; i < degree; i++, root = gfMultiply(root, 0x02)) {
    for (let j = 0; j < degree; j++) {
      result[j] = gfMultiply(result[j], root)
      if (j + 1 < degree) result[j] ^= result[j + 1]
    }
  }
  divisors.set(degree, result)
  return result
}

function rsRemainder(data: Uint8Array, divisor: Uint8Array) {
  const result = new Uint8Array(divisor.length)
  for (let k = 0; k < data.length; k++) {
    const factor = data[k] ^ result[0]
    result.copyWithin(0, 1)
    result[result.length - 1] = 0
    if (!factor) continue
    const lf = LOG[factor]
    for (let i = 0; i < divisor.length; i++) {
      if (divisor[i]) result[i] ^= EXP[LOG[divisor[i]] + lf]
    }
  }
  return result
}

interface QrMatrix {
  size: number
  // size*size, row-major; 1 = dark module
  modules: Uint8Array
}

// Recent results: a deck renders the same few codes again and again
// (re-mounts, the presenter view, export)
const cache = new Map<string, QrMatrix>()
const CACHE_SIZE = 32

/**
 * Encode `text` (UTF-8) at the smallest version that fits. With `boost`, the
 * error correction is raised as far as it goes without a bigger symbol.
 */
export function encodeQr(text: string, ecc: Ecc = 'M', boost = true): QrMatrix {
  const key = `${ecc}${boost ? '+' : ''}\n${text}`
  const hit = cache.get(key)
  if (hit) return hit
  const result = encode(text, ecc, boost)
  if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value!)
  cache.set(key, result)
  return result
}

function encode(text: string, ecc: Ecc, boost: boolean): QrMatrix {
  const bytes = new TextEncoder().encode(text)

  let ver = 1
  for (; ; ver++) {
    if (ver > 40) throw new RangeError('QR code: text too long')
    if (segmentBits(ver, bytes.length) <= numDataCodewords(ver, ecc) * 8) break
  }
  const used = segmentBits(ver, bytes.length)
  if (boost) {
    for (const e of ECC_ORDER.slice(ECC_ORDER.indexOf(ecc) + 1)) {
      if (used <= numDataCodewords(ver, e) * 8) ecc = e
    }
  }

  // Data codewords: mode, count, bytes, terminator; pad bytes fill the rest
  const data = new Uint8Array(numDataCodewords(ver, ecc))
  let bit = 0
  const push = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--, bit++) data[bit >>> 3] |= ((val >>> i) & 1) << (7 - (bit & 7))
  }
  push(0b0100, 4)
  push(bytes.length, ver <= 9 ? 8 : 16)
  for (const b of bytes) push(b, 8)
  // The terminator and the byte padding are zero bits, already there
  for (let i = (bit + 4 + 7) >>> 3, pad = 0xEC; i < data.length; i++, pad ^= 0xEC ^ 0x11) data[i] = pad

  return drawSymbol(ver, ecc, interleave(data, ver, ecc))
}

// Split into blocks, add ECC to each, interleave the blocks' bytes
function interleave(data: Uint8Array, ver: number, ecc: Ecc) {
  const numBlocks = NUM_ERROR_CORRECTION_BLOCKS[ecc][ver]
  const blockEccLen = ECC_CODEWORDS_PER_BLOCK[ecc][ver]
  const rawCodewords = Math.floor(numRawDataModules(ver) / 8)
  const numShortBlocks = numBlocks - rawCodewords % numBlocks
  const shortBlockLen = Math.floor(rawCodewords / numBlocks)
  const divisor = rsDivisor(blockEccLen)

  const blocks: Uint8Array[] = []
  for (let i = 0, k = 0; i < numBlocks; i++) {
    const len = shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1)
    const dat = data.subarray(k, k + len)
    k += len
    // Short blocks get a placeholder byte so all blocks line up
    const block = new Uint8Array(shortBlockLen + 1)
    block.set(dat, 0)
    block.set(rsRemainder(dat, divisor), shortBlockLen + 1 - blockEccLen)
    blocks.push(block)
  }

  const result = new Uint8Array(rawCodewords)
  let n = 0
  for (let i = 0; i <= shortBlockLen; i++) {
    for (let j = 0; j < blocks.length; j++) {
      if (i !== shortBlockLen - blockEccLen || j >= numShortBlocks) result[n++] = blocks[j][i]
    }
  }
  return result
}

// The eight mask patterns, all periodic in 12 modules: a 12x12 tile each,
// 1 where a data module is inverted (looked up instead of computed per module)
const MASK_TILES = [
  (x: number, y: number) => (x + y) % 2 === 0,
  (_: number, y: number) => y % 2 === 0,
  (x: number) => x % 3 === 0,
  (x: number, y: number) => (x + y) % 3 === 0,
  (x: number, y: number) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x: number, y: number) => x * y % 2 + x * y % 3 === 0,
  (x: number, y: number) => (x * y % 2 + x * y % 3) % 2 === 0,
  (x: number, y: number) => ((x + y) % 2 + x * y % 3) % 2 === 0,
].map((invert) => {
  const tile = new Uint8Array(144)
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 12; x++) tile[y * 12 + x] = invert(x, y) ? 1 : 0
  }
  return tile
})

type SetModule = (x: number, y: number, dark: boolean) => void

/** Squares around (cx, cy), dark except the rings at the given distances */
function drawRings(set: SetModule, cx: number, cy: number, radius: number, light: number[]) {
  for (let dy = -radius; dy <= radius; dy++)
    for (let dx = -radius; dx <= radius; dx++) set(cx + dx, cy + dy, !light.includes(Math.max(Math.abs(dx), Math.abs(dy))))
}

function drawTiming(set: SetModule, size: number) {
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0)
    set(i, 6, i % 2 === 0)
  }
}

function drawFinders(set: SetModule, size: number) {
  const inside: SetModule = (x, y, dark) => { if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, dark) }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) drawRings(inside, cx, cy, 4, [2, 4])
}

function drawAlignment(set: SetModule, ver: number, size: number) {
  const positions = alignmentPositions(ver, size)
  const [first, last] = [positions[0], positions.at(-1)]
  const onFinder = (x: number, y: number) => (x === first && y === first) || (x === first && y === last) || (x === last && y === first)
  for (const x of positions)
    for (const y of positions) if (!onFinder(x, y)) drawRings(set, x, y, 2, [1])
}

function drawVersion(set: SetModule, ver: number, size: number) {
  if (ver < 7) return
  let rem = ver
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25)
  const bits = ver << 12 | rem
  for (let i = 0; i < 18; i++) {
    const bit = ((bits >>> i) & 1) === 1
    const a = size - 11 + i % 3
    const b = Math.floor(i / 3)
    set(a, b, bit)
    set(b, a, bit)
  }
}

/** Data modules in reading order: a zigzag through two-module columns */
function dataModules(size: number, isFunction: Uint8Array) {
  const places: number[] = []
  // column 6 is the timing pattern: the pairs left of it are one further left
  for (let right = size - 1; right >= 1; right -= right === 8 ? 3 : 2) {
    const upward = ((right + 1) & 2) === 0
    for (let vert = 0; vert < size; vert++) {
      const row = (upward ? size - 1 - vert : vert) * size
      if (!isFunction[row + right]) places.push(row + right)
      if (!isFunction[row + right - 1]) places.push(row + right - 1)
    }
  }
  return places
}

function drawCodewords(modules: Uint8Array, places: number[], codewords: Uint8Array) {
  const total = codewords.length * 8
  let i = 0
  for (const p of places) {
    if (i >= total) return
    modules[p] = (codewords[i >>> 3] >>> (7 - (i & 7))) & 1
    i++
  }
}

function masked(modules: Uint8Array, isFunction: Uint8Array, size: number, tile: Uint8Array) {
  const out = modules.slice()
  for (let y = 0, p = 0; y < size; y++) {
    const row = (y % 12) * 12
    for (let x = 0; x < size; x++, p++) {
      if (!isFunction[p]) out[p] ^= tile[row + x % 12]
    }
  }
  return out
}

function drawSymbol(ver: number, ecc: Ecc, codewords: Uint8Array): QrMatrix {
  const size = ver * 4 + 17
  const modules = new Uint8Array(size * size)
  const isFunction = new Uint8Array(size * size)
  const setFunction: SetModule = (x, y, dark) => {
    modules[y * size + x] = dark ? 1 : 0
    isFunction[y * size + x] = 1
  }
  // Timing patterns, then finders and alignment patterns over them
  drawTiming(setFunction, size)
  drawFinders(setFunction, size)
  drawAlignment(setFunction, ver, size)
  drawFormatBits(setFunction, size, ecc, 0) // reserves the area; redrawn per mask
  drawVersion(setFunction, ver, size)
  drawCodewords(modules, dataModules(size, isFunction), codewords)

  // Try each mask on a copy, keep the lowest penalty
  let best = { modules, score: Infinity }
  MASK_TILES.forEach((tile, mask) => {
    const candidate = masked(modules, isFunction, size, tile)
    drawFormatBits((x, y, dark) => { candidate[y * size + x] = dark ? 1 : 0 }, size, ecc, mask)
    const score = penalty(candidate, size, best.score)
    if (score < best.score) best = { modules: candidate, score }
  })
  return { size, modules: best.modules }
}

function alignmentPositions(ver: number, size: number) {
  if (ver === 1) return []
  const numAlign = Math.floor(ver / 7) + 2
  const step = Math.floor((ver * 8 + numAlign * 3 + 5) / (numAlign * 4 - 4)) * 2
  const result = [6]
  for (let pos = size - 7; result.length < numAlign; pos -= step) result.splice(1, 0, pos)
  return result
}

function drawFormatBits(set: (x: number, y: number, dark: boolean) => void, size: number, ecc: Ecc, mask: number) {
  const data = FORMAT_BITS[ecc] << 3 | mask
  let rem = data
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
  const bits = (data << 10 | rem) ^ 0x5412
  const bit = (i: number) => ((bits >>> i) & 1) === 1

  // Around the top-left finder
  for (let i = 0; i <= 5; i++) set(8, i, bit(i))
  set(8, 7, bit(6))
  set(8, 8, bit(7))
  set(7, 8, bit(8))
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i))
  // Split between the other two finders
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i))
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i))
  set(8, size - 8, true) // always dark
}

// The standard's penalty rules: N1 runs of 5+ and N3 finder-like 1:1:3:1:1
// patterns along each row and column, N2 2x2 blocks, N4 dark/light balance. Past
// `limit` (the best mask so far) the rest is not worth counting
function penalty(m: Uint8Array, size: number, limit: number) {
  let result = blockPenalty(m, size) + balancePenalty(m)
  for (let i = 0; i < size && result < limit; i++)
    result += linePenalty(m, size, i * size, 1) + linePenalty(m, size, i, size)
  return result
}

// One line of `size` modules from `start`, `step` apart: first its runs, by
// turns light and dark, with the light border as part of the first and last
function linePenalty(m: Uint8Array, size: number, start: number, step: number) {
  let result = 0
  let count = 0
  let color = 0
  let length = 0
  for (let i = 0, p = start; i < size; i++, p += step) {
    if (m[p] === color) {
      length++
      continue
    }
    if (length >= 5) result += length - 2
    runs[count++] = length
    color = m[p]
    length = 1
  }
  if (length >= 5) result += length - 2
  runs[count++] = length
  if (color) runs[count++] = 0 // it ends dark: the border alone is the last run
  runs[0] += size
  runs[count - 1] += size
  for (let i = 3; i < count - 2; i += 2) result += finderLike(i) * 40
  return result
}
const runs = new Int32Array(180) // the longest line, 177 modules, and the border

// Dark 1:1:3:1:1 around the run at `i`, four times as wide a light run on
// one side (counts once for each side)
function finderLike(i: number) {
  const n = runs[i - 1]
  if (runs[i] !== n * 3 || runs[i - 2] !== n || runs[i + 1] !== n || runs[i + 2] !== n) return 0
  const before = runs[i - 3]
  const after = runs[i + 3]
  return (before >= n && after >= n * 4 ? 1 : 0) + (before >= n * 4 && after >= n ? 1 : 0)
}

function blockPenalty(m: Uint8Array, size: number) {
  let result = 0
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0, p = y * size; x < size - 1; x++, p++) {
      if (m[p] === m[p + 1] && m[p] === m[p + size] && m[p] === m[p + size + 1]) result += 3
    }
  }
  return result
}

function balancePenalty(m: Uint8Array) {
  let dark = 0
  for (const module of m) dark += module
  return (Math.ceil(Math.abs(dark * 20 - m.length * 10) / m.length) - 1) * 10
}

/**
 * The dark modules as one SVG path in a viewBox of size + 2*border, each run of
 * dark modules in a row merged into one rectangle (a few hundred commands
 * instead of thousands of <rect>s).
 */
export function qrPath({ size, modules }: QrMatrix, border: number) {
  let d = ''
  for (let y = 0; y < size; y++) {
    for (let x = 0, p = y * size; x < size; x++, p++) {
      if (!modules[p]) continue
      const start = x
      while (x + 1 < size && modules[p + 1]) {
        x++
        p++
      }
      d += `M${start + border} ${y + border}h${x - start + 1}v1h${start - x - 1}z`
    }
  }
  return d
}
