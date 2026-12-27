// Contact links for <Person>, the speaker layout and the end slide's
// `questions` panel: a list where each entry is a URL, an e-mail address, a
// `{ label, url }`, or `{ github: name }` and the like.

export interface ContactLink { label: string, url: string, kind: string }

const SITES: Record<string, (name: string) => string> = {
  github: n => `https://github.com/${n}`,
  gitlab: n => `https://gitlab.com/${n}`,
  x: n => `https://x.com/${n}`,
  twitter: n => `https://x.com/${n}`,
  linkedin: n => `https://www.linkedin.com/in/${n}`,
  bluesky: n => `https://bsky.app/profile/${n}`,
  mastodon: (n) => {
    const m = /^@?([^@]+)@(.+)$/.exec(n)
    return m ? `https://${m[2]}/@${m[1]}` : n
  },
  web: n => (/^https?:\/\//.test(n) ? n : `https://${n}`),
}

const HOSTS: [RegExp, string][] = [
  [/(^|\.)github\.com$/, 'github'],
  [/(^|\.)gitlab\.com$/, 'gitlab'],
  [/(^|\.)(x|twitter)\.com$/, 'x'],
  [/(^|\.)linkedin\.com$/, 'linkedin'],
  [/(^|\.)bsky\.app$/, 'bluesky'],
]

/** The first letters of a name's first two words */
export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => [...w][0]).join('').toUpperCase()

const EMAIL = /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/

/** What a URL is (a site's name, or web) and a short label for it */
function fromUrl(url: string): ContactLink {
  try {
    const u = new URL(url)
    const host = u.hostname.replace(/^www\./, '')
    const kind = HOSTS.find(([re]) => re.test(host))?.[1] ?? 'web'
    const path = u.pathname.replace(/\/+$/, '')
    return { kind, url, label: kind === 'web' ? host + path : (path.split('/').filter(Boolean).pop() ?? host).replace(/^@/, '@') }
  }
  catch {
    return { kind: 'web', url, label: url }
  }
}

const mailLink = (mail: string): ContactLink => ({ kind: 'email', url: `mailto:${mail}`, label: mail })

function fromText(text: string): ContactLink[] {
  const s = text.trim()
  if (!s) return []
  const mail = s.replace(/^mailto:/, '')
  if (EMAIL.test(mail)) return [mailLink(mail)]
  return [fromUrl(/^([a-z]+:\/\/|tel:|[/.#])/i.test(s) ? s : `https://${s}`)]
}

/** One `github: name` of an entry; keys that aren't a site give nothing */
function fromHandle([key, name]: [string, unknown]): ContactLink[] {
  if (typeof name !== 'string') return []
  if (key === 'email') return [mailLink(name)]
  const site = key.toLowerCase()
  if (!name || !SITES[site]) return []
  return [{
    kind: site === 'twitter' ? 'x' : site,
    url: SITES[site](name.replace(/^@(?=[^@]+$)/, '')),
    label: site === 'web' ? name.replace(/^https?:\/\//, '') : name,
  }]
}

function fromEntry(entry: Record<string, unknown>): ContactLink[] {
  if (typeof entry.url !== 'string') return Object.entries(entry).flatMap(fromHandle)
  return fromText(entry.url).map(link => ({ ...link, label: typeof entry.label === 'string' ? entry.label : link.label }))
}

export function contactLinks(value: unknown): ContactLink[] {
  return [value].flat().flatMap((item) => {
    if (typeof item === 'string') return fromText(item)
    return item && typeof item === 'object' ? fromEntry(item as Record<string, unknown>) : []
  })
}
