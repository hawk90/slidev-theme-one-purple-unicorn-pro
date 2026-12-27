// What runs beside the slides: each entry starts one feature when the deck
// uses it and returns how to stop it.

import { configs, useNav } from '@slidev/client'
import { watchMissingAssets } from './authoring'
import { advanceDelay, startAutoAdvance } from './auto-advance'
import { watchCodeMorph } from './code-morph'
import { watchDarkChrome } from './dark-chrome'
import type { Info } from './frontmatter'
import { isOff, isOn, ownFrontmatter } from './frontmatter'
import { glossaryEntries, watchGlossary } from './glossary'
import { watchLightbox } from './lightbox'
import { durationSeconds } from './pace'
import { playgroundLangs, watchPlaygrounds } from './playground'
import { watchPrintLinks } from './print-links'
import { watchSlideArrival } from './slide-arrival'
import { watchStaggerClicks } from './stagger'

export function startDeckFeatures(nav: ReturnType<typeof useNav>, headmatter: Info): () => void {
  const { currentPage, clicks, slides, isPrintMode, isPresenter } = nav
  const own = (no: number) => ownFrontmatter(slides.value[no - 1]?.meta?.slide)
  /** Whether the headmatter or any slide sets it */
  const uses = (key: string) => !!headmatter[key] || slides.value.some(r => ownFrontmatter(r.meta?.slide)[key])
  const stops = [watchDarkChrome(currentPage), watchMissingAssets(currentPage)]

  if (isPrintMode.value) {
    if (!isOff(headmatter.printUrls)) stops.push(watchPrintLinks())
  }
  else {
    stops.push(watchSlideArrival(), watchStaggerClicks(currentPage, clicks), watchLightbox(isOn(headmatter.lightbox)))
    if (configs.transition === 'view-transition'
      || slides.value.some(r => (r.meta?.transition ?? r.meta?.slide?.frontmatter?.transition) === 'view-transition'))
      stops.push(watchCodeMorph(Number(configs.magicMoveDuration) || 800))
    if (uses('glossary'))
      stops.push(watchGlossary(no => glossaryEntries(headmatter.glossary, own(no).glossary)))
    // the presenter view's steps reach the audience's, so only that one advances
    if (!isPresenter.value && uses('playground'))
      stops.push(watchPlaygrounds(no => playgroundLangs(own(no).playground ?? headmatter.playground)))
    if (!isPresenter.value && uses('autoAdvance'))
      stops.push(startAutoAdvance(nav, () => advanceDelay(own(currentPage.value).autoAdvance, headmatter.autoAdvance),
        isOn(headmatter.autoAdvanceLoop), (durationSeconds(headmatter.autoAdvanceIdle) ?? 30) * 1000))
  }
  return () => stops.forEach(stop => stop())
}
