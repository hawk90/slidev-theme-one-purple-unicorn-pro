// Every case in one color scheme: nothing in the console, nothing outside the
// slide, no NaN, and the same look at a click whichever way it is reached.

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { BLEEDS } from './cases.mjs'
import { numbered, serve } from './deck.mjs'
import { broken, difference, leaks, moving, outside } from './page.mjs'

export function testStates(scheme, port) {
  describe(`every component, ${scheme}, reduced motion`, () => {
    let deck, view
    before(async () => {
      deck = await serve(port)
      view = await deck.open({ scheme })
      await view.load(1)
      view.said()
    })
    after(() => deck?.close())

    for (const { no, component, title } of numbered) {
      it(title, () => view.keeping(title, async () => {
        await view.go(no)
        const looks = [await view.look(no)]
        const total = await view.clicks()
        for (let click = 1; click <= total; click++) {
          await view.go(no, click)
          looks.push(await view.look(no))
        }
        const found = {
          outside: BLEEDS.slide.includes(component) ? [] : await view.page.evaluate(outside, { no, pastComponent: !BLEEDS.component.includes(component) }),
          broken: await view.page.evaluate(broken, no),
          leaks: await view.page.evaluate(leaks, no),
          moving: await view.page.evaluate(moving, no),
        }
        for (let click = total - 1; click >= 0; click--) {
          await view.go(no, click)
          assert.equal(difference(looks[click], await view.look(no)), null, `back at click ${click}`)
        }
        assert.deepEqual({ ...found, console: view.said() }, { outside: [], broken: [], leaks: [], moving: [], console: [] })
      }))
    }
  })
}
