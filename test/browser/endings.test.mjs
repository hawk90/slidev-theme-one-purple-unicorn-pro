// However a slide is reached, it ends up the same: clicked through, opened at
// a click, with its animations played, and in an export (its last click).

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { numbered, serve } from './deck.mjs'
import { difference } from './page.mjs'

// Not the same in an export on purpose: what only works live has a picture or
// a code there, and what is dragged or zoomed no handle
const LIVE = ['Countdown', 'LiveDemo', 'GoogleForm', 'Browser', 'PresenterNote', 'Interactive', 'ImageCompare', 'PanZoom']
const usual = numbered.filter(s => s.name === 'usual' || s.component === 'Timeline')

describe('the same slide, however it is reached', () => {
  let deck, view
  const last = new Map() // each slide's clicks, and its look after them
  const reopen = async (options) => {
    await view?.close() // the pages of one server follow each other
    view = await deck.open(options)
    await view.load(1)
  }
  before(async () => {
    deck = await serve(3750)
    await reopen()
    for (const { no } of numbered) {
      await view.go(no)
      const clicks = await view.clicks()
      if (clicks) await view.go(no, clicks)
      last.set(no, { clicks, look: await view.look(no) })
    }
  })
  after(() => deck?.close())

  it('opened at its last click', async (t) => {
    for (const { no, title } of numbered.filter(s => last.get(s.no).clicks && s.name !== 'many')) {
      await view.load(no, last.get(no).clicks)
      await t.test(title, () => view.keeping(`opened ${title}`, async () => assert.equal(difference(last.get(no).look, await view.look(no)), null)))
    }
  })

  it('with its animations played', async (t) => {
    await reopen({ reduced: false })
    for (const { no, title, component } of usual) {
      await view.go(no, last.get(no).clicks)
      await t.test(title, () => view.keeping(`animated ${title}`, async () => {
        await view.settled(no)
        await view.wait(component === 'EChart' ? 1200 : 100) // it animates on its own
        await view.settled(no)
        assert.equal(difference(last.get(no).look, await view.look(no)), null)
      }))
    }
  })

  it('in an export', async (t) => {
    await reopen()
    await view.exported()
    for (const { no, title, component } of numbered) {
      if (LIVE.includes(component)) continue
      await t.test(title, async () => assert.equal(difference(last.get(no).look, await view.look(no)), null))
    }
  })
})
