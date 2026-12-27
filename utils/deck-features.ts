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
  const uses = (key: string) => !!headmatter[key] || slides.value.some(r => ownFrontmatter(r.meta?.slide)[key])
  const presenting = !isPrintMode.value
  // the presenter view's steps reach the audience's, so there only that one acts
  const audience = presenting && !isPresenter.value
  const morphs = configs.transition === 'view-transition'
    || slides.value.some(r => (r.meta?.transition ?? r.meta?.slide?.frontmatter?.transition) === 'view-transition')

  const features: [used: boolean, start: () => () => void][] = [
    [true, () => watchDarkChrome(currentPage)],
    [true, () => watchMissingAssets(currentPage)],
    [!presenting && !isOff(headmatter.printUrls), watchPrintLinks],
    [presenting, watchSlideArrival],
    [presenting, () => watchStaggerClicks(currentPage, clicks)],
    [presenting, () => watchLightbox(isOn(headmatter.lightbox), currentPage)],
    [presenting && morphs, () => watchCodeMorph(Number(configs.magicMoveDuration) || 800)],
    [presenting && uses('glossary'), () => watchGlossary(no => glossaryEntries(headmatter.glossary, own(no).glossary))],
    [audience && uses('playground'), () => watchPlaygrounds(no => playgroundLangs(own(no).playground ?? headmatter.playground))],
    [audience && uses('autoAdvance'), () => startAutoAdvance(
      nav,
      () => advanceDelay(own(currentPage.value).autoAdvance, headmatter.autoAdvance),
      isOn(headmatter.autoAdvanceLoop),
      (durationSeconds(headmatter.autoAdvanceIdle) ?? 30) * 1000,
    )],
  ]
  const stops = features.filter(([used]) => used).map(([, start]) => start())
  return () => stops.forEach(stop => stop())
}
