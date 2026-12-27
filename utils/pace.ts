// The talk's time against the slides done (pace-marker.ts, auto-advance.ts).

const UNITS: Record<string, number> = {
  s: 1, sec: 1, secs: 1,
  m: 60, min: 60, mins: 60,
  h: 3600, hr: 3600, hrs: 3600, hour: 3600, hours: 3600,
}

/** "mm:ss" or "h:mm:ss"; NaN when it isn't */
function clockSeconds(text: string) {
  const parts = text.split(':').map(Number)
  return parts.length > 3 ? Number.NaN : parts.reduce((sum, n) => sum * 60 + n, 0)
}

/** "1h15m", "30 min"; NaN when something else is in it */
function unitSeconds(text: string) {
  const amount = /([\d.]+)\s*([a-z]+)/gi
  if (text.replace(amount, '').trim()) return Number.NaN
  return [...text.matchAll(amount)].reduce((sum, [, n, unit]) => sum + Number(n) * (UNITS[unit.toLowerCase()] ?? Number.NaN), 0)
}

function parseSeconds(value: unknown) {
  if (typeof value === 'number') return value
  const text = String(value ?? '').trim().replace(/^\+/, '')
  if (text.includes(':')) return clockSeconds(text)
  return /[a-z]/i.test(text) ? unitSeconds(text) : Number(text)
}

/**
 * Seconds in a Slidev `duration`: a number (seconds), "mm:ss", "h:mm:ss", or
 * units ("30min", "1h15m", "90s"). Slidev's default is 30min. Null when it
 * can't be read or isn't positive.
 */
export function durationSeconds(value: unknown): number | null {
  const seconds = parseSeconds(value)
  return Number.isFinite(seconds) && seconds > 0 ? seconds : null
}

/** 5400 → "1 h 30 min", 90 → "1 min 30 s" */
export function durationText(seconds: number): string {
  const s = Math.round(seconds)
  const amounts: [number, string][] = [[Math.floor(s / 3600), 'h'], [Math.floor(s / 60) % 60, 'min'], [s % 60, 's']]
  return amounts.filter(([n]) => n).map(([n, unit]) => `${n} ${unit}`).join(' ')
}

export type PaceState = 'on' | 'behind' | 'late'

/**
 * Where the time marker goes (percent of the bar, capped at 100) and how the
 * talk is doing: `on` while the slides keep up with the time (within `slack`
 * percent), `behind` up to `late` percent behind, then `late`.
 */
export function pace(elapsedMs: number, durationS: number, slidePercent: number, slack = 5, late = 15): { percent: number, state: PaceState } {
  const percent = Math.min(100, Math.max(0, elapsedMs / 1000 / durationS * 100))
  const gap = percent - slidePercent
  return { percent, state: gap <= slack ? 'on' : gap <= late ? 'behind' : 'late' }
}

/** Milliseconds on Slidev's shared timer (presenter view), 0 when stopped */
export function timerElapsed(timer: { status?: string, startedAt?: number, pausedAt?: number } | undefined, now: number): number {
  if (!timer || timer.status === 'stopped' || !timer.startedAt) return 0
  if (timer.status === 'paused') return Math.max(0, (timer.pausedAt ?? 0) - timer.startedAt)
  return Math.max(0, now - timer.startedAt)
}
