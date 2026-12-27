// However a slide is reached, it ends up the same: clicked through, opened at
// a click, with its animations played, and in an export (its last click).

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { named, SERIAL } from './deck.mjs'
import { difference } from './page.mjs'

// Not the same in an export on purpose: what only works live has a picture or
// a code there, what is dragged or zoomed no handle, typed text no cursor, and
// a sentence is all in focus
const LIVE = ['Countdown', 'LiveDemo', 'GoogleForm', 'Browser', 'PresenterNote', 'Interactive', 'ImageCompare', 'PanZoom', 'Typewriter', 'FocusText']

export const testEndings = (deck, cases) => describe(`the same however reached, ${named(cases)}`, SERIAL, () => {
  let view
  const last = new Map() // each slide's clicks, and its look after them
  const reopen = async (options) => {
    await view?.close()
    view = await deck().open(cases, options)
    await view.load(1)
  }
  before(async () => {
    await reopen()
    for (const { no } of cases) {
      await view.go(no)
      const clicks = await view.clicks()
      if (clicks) await view.go(no, clicks)
      last.set(no, { clicks, look: await view.look(no) })
    }
  })
  after(() => view?.close())

  it('opened at its last click', async (t) => {
    for (const { no, title } of cases.filter(s => last.get(s.no).clicks && s.name !== 'many')) {
      await view.load(no, last.get(no).clicks)
      await t.test(title, () => view.keeping(`opened ${title}`, async () => assert.equal(difference(last.get(no).look, await view.look(no)), null)))
    }
  })

  it('with its animations played', async (t) => {
    await reopen({ reduced: false })
    await view.ahead()
    for (const { no, title } of cases.filter(s => s.name === 'usual' || s.component === 'Timeline')) {
      await view.go(no, last.get(no).clicks)
      await t.test(title, () => view.keeping(`animated ${title}`, async () => {
        await view.settled(no)
        assert.equal(difference(last.get(no).look, await view.look(no)), null)
      }))
    }
  })

  it('in an export', async (t) => {
    await reopen()
    await view.exported(cases[0].no, cases.at(-1).no)
    for (const { no, title, component } of cases) {
      if (LIVE.includes(component)) continue
      await t.test(title, async () => assert.equal(difference(last.get(no).look, await view.look(no)), null))
    }
  })
})
