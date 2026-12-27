// What moves when it arrives is seen to move: also where it shows later than
// its slide, in a v-click or a tab.

import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { named, SERIAL } from './deck.mjs'

const LIST = '- One\n- Two\n- Three'
const MOVING = {
  'DrawOn': '<DrawOn><svg viewBox="0 0 100 40" width="200"><path d="M5 20 H95" stroke="red" fill="none" /></svg></DrawOn>',
  'Stat count': '<Stat :value="1234" count label="Users" />',
  'Benchmark': '<Benchmark :results="[{ label: \'A\', value: 3 }, { label: \'B\', value: 5 }]" />',
  'Chart': '<Chart :data="[3, 5, 4]" :labels="[\'a\', \'b\', \'c\']" />',
  'Meter': '<Meter :value="70" animate label="Done" />',
  'Radar': '<Radar :axes="[\'a\', \'b\', \'c\']" :data="[1, 2, 3]" />',
  'TextIn': '<TextIn>Words that rise</TextIn>',
  'TextIn decode': '<TextIn effect="decode">Words that settle</TextIn>',
  'TextIn draw': '<TextIn effect="draw">Outline</TextIn>',
  'Typewriter': '<Typewriter text="Typed out" speed="20ms" delay="0s" />',
  'Typewriter loop': '<Typewriter :text="[\'One\', \'Two\']" speed="20ms" hold="0.1s" delay="0s" loop />',
  'Marker': '<Marker>A marked phrase</Marker>',
  'SwapText': '<SwapText :words="[\'One\', \'Another\']" every="300ms" loop />',
  'RollingNumber': '<RollingNumber value="1,234" />',
  'SplitFlap': '<SplitFlap text="GATE 7" />',
  'Handwriting': '<Handwriting text="손글씨" />',
  'an entrance class': '<div class="anim-fade-up">Text</div>',
  'a stagger': `<div class="stagger">\n\n${LIST}\n\n</div>`,
}
const PLACES = {
  'a v-click': html => `<div v-click><div class="later">\n\n${html}\n\n</div></div>`,
  'a later tab': html => `<ClickTabs :tabs="['A', 'B']">\n<template #tab1>\n\nFirst\n\n</template>\n<template #tab2>\n<div class="later">\n\n${html}\n\n</div>\n</template>\n</ClickTabs>`,
}

export const arrivals = Object.entries(PLACES).flatMap(([place, put]) => Object.entries(MOVING).map(([what, html]) => ({ what, place, html: put(html) })))
  .map((s, i) => ({ ...s, no: i + 2, title: `${s.what} in ${s.place}`, markdown: `---\ntransition: none\n---\n\n# ${s.what}\n\n${s.html}\n` }))

/** (in the page) The states what is in `.later` goes through in 400 ms from click 1 */
async function statesAfterClick(no) {
  const later = document.querySelector(`[data-slidev-no="${no}"] .later`)
  const state = () => later.innerHTML + [...later.querySelectorAll('*')].map((el) => {
    const r = el.getBoundingClientRect()
    const { opacity, strokeDashoffset, backgroundSize } = getComputedStyle(el)
    return [r.x, r.y, r.width, r.height, opacity, Number.parseFloat(strokeDashoffset), Number.parseFloat(backgroundSize)].map(v => Math.round(v * 10)).join()
  }).join(';')
  const seen = new Set()
  window.__slidev__.nav.go(no, 1)
  for (const end = performance.now() + 400; performance.now() < end;) {
    await new Promise(requestAnimationFrame)
    seen.add(state())
  }
  return seen.size
}

export const testArrivals = (deck, cases) => describe(`what moves is seen to, shown late, ${named(cases)}`, SERIAL, () => {
  let view
  before(async () => {
    view = await deck().open(cases, { reduced: false })
    await view.load(1)
  })
  after(() => view?.close())
  it('a transition class left behind does not hold the entrances', async () => {
    const { no } = cases[0]
    await view.go(no)
    const held = await view.page.evaluate(async (no) => {
      const page = document.querySelector(`[data-slidev-no="${no}"]`)
      // (the theme starts to watch a moment after the page is there)
      for (let i = 0; i < 60 && !page.classList.contains('slide-arriving'); i++) {
        page.classList.remove('v-enter-active')
        page.classList.add('v-enter-active')
        await new Promise(requestAnimationFrame)
      }
      return page.classList.contains('slide-arriving')
    }, no)
    assert.ok(held)
    await view.page.waitForSelector(`[data-slidev-no="${no}"]:not(.slide-arriving, .v-enter-active)`, { timeout: 3000 })
  })
  for (const { no, title, html } of cases) {
    it(title, async () => {
      await view.go(no)
      await view.page.waitForTimeout(1600) // longer than any of them plays
      const states = await view.page.evaluate(statesAfterClick, no)
      assert.ok(states > 5, `${states} states: it had played before it was shown`)
    })
    if (!/ loop /.test(html)) continue
    it(`${title}: stops when its slide is left`, async () => {
      await view.go(no)
      await view.page.evaluate(no => window.__slidev__.nav.go(no, 1), no)
      await view.page.waitForTimeout(400)
      await view.go(no === cases[0].no ? cases[1].no : cases[0].no)
      const changes = await view.page.evaluate(async (no) => {
        await new Promise(r => setTimeout(r, 600)) // what was on its way ends
        let changes = 0
        const observer = new MutationObserver((all) => { changes += all.length })
        observer.observe(document.querySelector(`[data-slidev-no="${no}"] .later`), { subtree: true, childList: true, characterData: true })
        await new Promise(r => setTimeout(r, 800))
        observer.disconnect()
        return changes
      }, no)
      assert.equal(changes, 0)
    })
  }
})
