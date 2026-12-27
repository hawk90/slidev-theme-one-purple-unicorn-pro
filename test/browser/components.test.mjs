// Every component in Chromium. The cases are cut into parts that run side by
// side, each in a page of its own; the parts share the servers.

import { after, before, describe } from 'node:test'
import { PAGES } from '../../scripts/lib/walk.mjs'
import { acts, testActs } from './acts.mjs'
import { arrivals, testArrivals } from './arrival.mjs'
import { numbered, numberedNarrow, serve } from './deck.mjs'
import { testEndings } from './endings.mjs'
import { testNarrow } from './narrow.mjs'
import { testStates } from './states.mjs'

const PART = 46 // cases
const parts = (cases, size = PART) => Array.from({ length: Math.ceil(cases.length / size) }, (_, i) => cases.slice(i * size, (i + 1) * size))

describe('every component', { concurrency: PAGES }, () => {
  const decks = {}
  before(async () => {
    // each kept as soon as it is up, so that after() closes it if the other fails
    const up = await Promise.allSettled([serve(3710), serve(3730, numberedNarrow), serve(3750, arrivals), serve(3770, acts)])
    ;[decks.whole, decks.narrow, decks.arrivals, decks.acts] = up.map(s => s.value)
    const failed = up.find(s => s.status === 'rejected')
    if (failed) throw failed.reason
  })
  after(() => Promise.all(Object.values(decks).map(deck => deck?.close())))

  // the longest first
  for (const part of parts(numbered)) testEndings(() => decks.whole, part)
  testActs(() => decks.acts)
  for (const part of parts(arrivals, 4)) testArrivals(() => decks.arrivals, part)
  for (const scheme of ['light', 'dark']) for (const part of parts(numbered)) testStates(() => decks.whole, scheme, part)
  for (const part of parts(numberedNarrow)) testNarrow(() => decks.narrow, part)
})
