// Every component in a narrow column: nothing past it and no
// short word broken, before and after its clicks.

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { BLEEDS } from './cases.mjs'
import { numberedNarrow, serve } from './deck.mjs'
import { broken, leaks, outside } from './page.mjs'

describe('every component in a narrow column', () => {
  let deck, view
  before(async () => {
    deck = await serve(3770, numberedNarrow)
    view = await deck.open()
    await view.load(1)
    view.said()
  })
  after(() => deck?.close())

  for (const { no, component, title } of numberedNarrow) {
    if (BLEEDS.slide.includes(component)) continue
    it(title, () => view.keeping(`narrow ${title}`, async () => {
      const check = async () => ({
        outside: await view.page.evaluate(outside, { no, pastComponent: !BLEEDS.component.includes(component) }),
        broken: await view.page.evaluate(broken, no),
        leaks: await view.page.evaluate(leaks, no),
        console: view.said(),
      })
      await view.go(no)
      const clean = { outside: [], broken: [], leaks: [], console: [] }
      assert.deepEqual(await check(), clean)
      const clicks = await view.clicks()
      if (!clicks) return
      await view.go(no, clicks)
      assert.deepEqual(await check(), clean, 'after its clicks')
    }))
  }
})
