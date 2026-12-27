// What a <QRCode /> holds: its `url`, or the deck's public address.

/** Schemes a code must not hold: opening them runs or smuggles content */
const UNSAFE_SCHEME = /^\s*(javascript|data|vbscript|file):/i

export const isSafeTarget = (text: string) => !UNSAFE_SCHEME.test(text)

export const isHttp = (text: string) => /^https?:\/\//i.test(text)

// Hosts only this machine or its network can open
const LOCAL_NAME = /^$|^localhost$|\.local(host)?$/ // *.local: mDNS
const V4 = /^\d+(\.\d+){3}$/
const PRIVATE_V4 = /^(0|10|127|172\.(1[6-9]|2\d|3[01])|192\.168|169\.254)\./
const PRIVATE_V6 = /^(::1?$|f[cd]|fe[89ab])/ // loopback, unique local fc00::/7, link-local fe80::/10

/**
 * Whether a phone in the audience could open this host. An intranet deck on a
 * private address sets `url` itself.
 */
export function isPublicHost(hostname: string) {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (V4.test(h)) return !PRIVATE_V4.test(h)
  if (h.includes(':')) return !PRIVATE_V6.test(h)
  return !LOCAL_NAME.test(h)
}

export interface DeckUrlInput {
  /** `seoMeta.ogUrl` from the headmatter */
  ogUrl?: unknown
  /** location.origin and import.meta.env.BASE_URL of the running deck */
  origin: string
  base: string
  /** Slidev's routerMode: history (default) | hash | memory */
  routerMode?: string
  /** A slide number to link to, or none for the deck itself */
  slide?: number
}

/**
 * The deck's address for the audience, or null when there is none to give:
 * `seoMeta.ogUrl` (http/https) if set, else where the deck is served, but only
 * from a public host (a dev server or `slidev export` runs on localhost).
 */
export function deckUrl({ ogUrl, origin, base, routerMode, slide }: DeckUrlInput): string | null {
  let root: string
  if (typeof ogUrl === 'string' && isHttp(ogUrl)) root = ogUrl.replace(/\/?$/, '/')
  else {
    let host = ''
    try { host = new URL(origin).hostname } catch {}
    if (!isPublicHost(host)) return null
    root = origin + base
  }
  if (slide === undefined || routerMode === 'memory') return root // memory: no per-slide URLs
  return routerMode === 'hash' ? `${root}#/${slide}` : `${root}${slide}`
}
