<template>
  <!-- parallax: one wide image behind every slide, shifting a little per
       page; the slides turn translucent over it (styles below) -->
  <div
    v-if="parallax"
    class="deck-parallax"
    :style="parallax"
    aria-hidden="true"
  />

  <ProgressBar v-if="showBar && !ide" :progress="progress" :pace="showPace" />

  <!-- Footer info line: title · author · event · date (opt-in, `footer:`) -->
  <div v-if="footer && !ide" class="slide-footer slide-chrome">
    <img v-if="footer.logo" :src="resolveAssetUrl(footer.logo)" alt="" class="slide-footer-logo" />
    <span v-if="footer.text" class="slide-footer-text">{{ footer.text }}</span>
  </div>

  <!-- aside: a deep-dive slide's rail and corner tag -->
  <template v-if="asideLabel">
    <div class="slide-aside-rail slide-chrome" />
    <div class="slide-aside-tag slide-chrome">{{ asideLabel }}</div>
  </template>

  <ConfidentialRibbon v-if="ribbon" :ribbon="ribbon" />

  <!-- fit: where this layer sits, to find its slide (utils/autofit.ts) -->
  <span v-if="fitOn" class="fit-marker" :data-page="currentPage" :data-reserve="fitReserve" hidden />

  <!-- screen readers hear the slide change (not in exports) -->
  <div v-if="!isPrintMode" class="sr-only" aria-live="polite" aria-atomic="true">{{ announcement }}</div>

  <!-- wip: a draft watermark (exports too) -->
  <div v-if="wip" class="slide-wip slide-chrome" aria-hidden="true"><span>{{ wip }}</span></div>

  <LayoutGuide v-if="layoutGuide && !isPrintMode" />

  <!-- ide: true: file tabs and a status bar (it shows the page) -->
  <IdeChrome v-if="ide" :options="ide" />

  <div v-if="showPageNumber && !ide" class="slide-indicator slide-chrome">
    {{ pageText }}
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { configs, resolveAssetUrl, useNav } from '@slidev/client'
import { ribbonOf } from './utils/ribbon'
import { useParallax } from './utils/parallax'
import { MEDIA_LAYOUTS, NO_PAGE_NUMBER_LAYOUTS } from './utils/layouts'
import { formatPageNumber, pageLabels, parsePageList } from './utils/pages'
import { startDeckFeatures } from './utils/deck-features'
import { layoutGuide, wipLabel } from './utils/authoring'
import { highContrast, useSlideAnnouncement } from './utils/a11y'
import { hasAutofitAddon } from './utils/autofit'
import { useOverflowWarning, useSlideFit } from './utils/slide-fit'
import { headmatterOf, isHeadmatterSlide, isOff, isOn, ownFrontmatter } from './utils/frontmatter'
import { progressMode as modeOf, progressPercent } from './utils/progress'
import { footerParts, footerSetting } from './utils/talk-info'
import { ideOptions } from './utils/ide'
import ConfidentialRibbon from './components/internal/ConfidentialRibbon.vue'
import IdeChrome from './components/internal/IdeChrome.vue'
import LayoutGuide from './components/internal/LayoutGuide.vue'
import ProgressBar from './components/internal/ProgressBar.vue'

const nav = useNav()
const { currentPage, total, currentLayout, currentSlideRoute, isPrintMode, slides } = nav

// Deck-wide options come from the headmatter (with Slidev's title fallback);
// `own` is what the slide itself sets, which wins where both can
const headmatter = headmatterOf(configs)
const slide = computed(() => currentSlideRoute.value?.meta?.slide)
const own = computed(() => ownFrontmatter(slide.value))

let stopFeatures = () => {}
onMounted(() => { stopFeatures = startDeckFeatures(nav, headmatter) })
onBeforeUnmount(() => stopFeatures())

// highContrast: true (headmatter) starts it on; shift+h toggles it
if (isOn(headmatter.highContrast)) highContrast.value = true

const isHidden = computed(() => NO_PAGE_NUMBER_LAYOUTS.includes(currentLayout.value))

// Export / print (PDF, PNG): progressBarInExport / pageNumberInExport /
// footerInExport (headmatter) turn each one off in exports only
const hiddenInExport = (key: string) => isPrintMode.value && isOff(headmatter[key])

// progressBar: always (default) | content | false (utils/progress.ts)
// progressBarSkip: pages without the bar, e.g. "1, 5, 10-12" or [1, 5, "10-12"]
// progressBarSkipMode:
//   "hide" (default) → only hide the bar on those pages
//   "exclude"        → also leave them out of the progress calculation
const progressMode = computed(() => modeOf(own.value.progressBar ?? headmatter.progressBar))
const skipPages = computed(() => parsePageList(headmatter.progressBarSkip, total.value))
const showBar = computed(() => {
  if (hiddenInExport('progressBarInExport')) return false
  if (skipPages.value.has(currentPage.value)) return false
  if (progressMode.value === 'off') return false
  return progressMode.value === 'always' || !isHidden.value
})
const progress = computed(() =>
  progressPercent(currentPage.value, total.value, skipPages.value, headmatter.progressBarSkipMode === 'exclude'))
const showPace = computed(() => !isPrintMode.value && isOn(headmatter.paceBar))

// What each page shows (utils/pages.ts): a slide's `pageNumber: skip` / `hold`
// and `appendix: true` change the count; `pageNumberFormat` (headmatter) is
// c/t (default) | c | c of t
const pages = computed(() => pageLabels(slides.value.map(s => s?.meta?.slide?.frontmatter ?? {})))
const pageText = computed(() => {
  const page = pages.value.labels[currentPage.value - 1]
  return page ? formatPageNumber(page, pages.value.total, headmatter.pageNumberFormat) : `${currentPage.value} / ${total.value}`
})

// pageNumber: false hides the page number (headmatter for the deck, or a slide)
const showPageNumber = computed(() => {
  if (isHidden.value || !pageText.value) return false
  if (isOff(own.value.pageNumber ?? headmatter.pageNumber)) return false
  return !hiddenInExport('pageNumberInExport')
})

// footer: true shows the talk's details from the headmatter (title · author ·
// event · date, and the logo: those that are set; see utils/talk-info.ts), or
// a list picks them in its order ([title, event]). A slide's own `footer`
// (false, true, a list) replaces the deck's for that slide, so a slide can
// also turn it on; `true` there keeps the deck's list. Hidden where the page
// number is (cover, intro, end, section), and by default on media layouts
// (image, iframe, full-image, full-split), whose picture or page reaches the
// bottom edge: there only the slide's own `footer` shows it. Not to be
// confused with <Footnote>.
const footer = computed(() => {
  if (isHidden.value || hiddenInExport('footerInExport')) return null
  const value = footerSetting(own.value.footer, headmatter.footer, MEDIA_LAYOUTS.includes(currentLayout.value))
  const parts = footerParts(value, headmatter)
  return parts && (parts.text || parts.logo) ? parts : null
})

// aside: true | "label" marks a deep-dive slide: an accent rail on the left
// edge and a corner tag ("Deep dive", or the label). Its own frontmatter only;
// not on title slides and section dividers.
const asideLabel = computed(() => {
  const v = slide.value?.frontmatter?.aside
  if (isHidden.value || v === undefined || v === null || isOff(v) || v === '') return ''
  return isOn(v) ? 'Deep dive' : String(v)
})

const parallax = useParallax(slides, currentPage, headmatter)

// ide: true (or { repo, branch, language }) in the headmatter: the IDE chrome
// replaces the progress bar, footer and page number; a slide's `ide: false`
// leaves it off there, and `ide: true` on a slide shows it on that slide alone
const ide = computed(() => {
  const v = own.value.ide
  if (v !== undefined && isOff(v)) return null
  const value = v === undefined || (isOn(v) && headmatter.ide) ? headmatter.ide : v
  return ideOptions(value, String(headmatter.title ?? ''))
})

// fit: true (a slide, or the headmatter; a slide's false wins) shrinks the
// slide's content to fit. Not with the slide's own zoom:, nor with
// slidev-addon-autofit in the deck. The footer line and the IDE status bar
// overlap the layout's padding: fitReserve is their room.
const fitReserve = computed(() => ide.value ? 22 : footer.value ? 28 : 0)
const fitOn = computed(() => slide.value?.frontmatter?.zoom === undefined
  && !hasAutofitAddon(headmatter.addons) && isOn(own.value.fit ?? headmatter.fit))
useSlideFit(nav, fitOn, fitReserve)
useOverflowWarning(nav, fitOn)

const announcement = useSlideAnnouncement(nav)

// wip: true (or a label) on a slide, or in the headmatter for every slide
const wip = computed(() => wipLabel(own.value.wip, headmatter.wip))

// confidential (headmatter): the corner ribbon, utils/ribbon.ts
const ribbon = computed(() => ribbonOf(headmatter.confidential, headmatter.confidentialOn,
  own.value.confidential, currentLayout.value, isHeadmatterSlide(slide.value)))
</script>

<style>
/* Authoring aids (utils/authoring.ts). Dev: content past the slide's bottom */
[data-overflow-warning] {
  outline: 2px dashed var(--one-dark-red);
  outline-offset: -4px;
}

/* A picture that didn't load: its path, where it would be */
img.asset-missing { display: none; }
.asset-missing-note {
  display: inline-block;
  padding: 0.5rem 0.75rem;
  border: 2px dashed var(--one-dark-red);
  border-radius: 6px;
  color: var(--one-dark-red);
  font-family: var(--font-mono);
  font-size: 0.75rem;
}

/* A Footnote sits where the footer line is: move it up while the line shows
   (the footer comes before the slides in the DOM, play and print alike;
   Footnote reads --footnote-bottom) */
.slide-footer ~ * {
  --footnote-bottom: var(--footnote-bottom-with-footer, 3.25rem);
  /* room the column layouts' bottom slot leaves above the line */
  --footer-clearance: var(--footer-clearance-with-footer, 1.5rem);
}
/* (A Footnote also moves up for a bottom stage indicator: StageProgress.vue) */

/* The page number's corner: blocks that run to the bottom of the slide and
   across its width (the column layouts' bottom slot, .stretch) stop above it
   (part of --bottom-reserve, styles/blocks.css; the indicator also comes
   before the slides). A Footnote already ends left of it (--footnote-right). */
.slide-indicator ~ * {
  --page-number-reserve: calc(var(--page-number-bottom, 1.5rem) + 1.5 * var(--page-number-size, 0.75rem) + 0.5rem);
}

/* parallax: the deck image, behind the slides (it comes first in the DOM).
   Each slide's background turns translucent in its own color, so dark layouts
   tint it dark and light slides light (a slide with `parallax: false` has no
   image under it, so it keeps its own). Theme variables: --parallax-tint (the
   headmatter's parallaxTint), --parallax-shift (20%: how far it travels over
   the deck), --parallax-duration */
.deck-parallax {
  position: absolute;
  top: 0;
  bottom: 0;
  /* wider than the slide by --parallax-shift, and moved left by that much
     over the deck: any image drifts, whatever its shape */
  width: calc(100% + var(--parallax-shift, 20%));
  left: calc(var(--_parallax-p, 0) * var(--parallax-shift, 20%) * -1);
  background-size: cover;
  background-repeat: no-repeat;
  background-position: center;
  transition: left var(--parallax-duration, 0.8s) var(--motion-ease-move);
  pointer-events: none;
}

:is(#slide-content, .print-slide-container):has(> .deck-parallax) {
  --_parallax-tint: var(--parallax-tint);
}

:is(#slide-content, .print-slide-container):has(> .deck-parallax) .slidev-layout {
  background: color-mix(in srgb, var(--slide-bg, var(--dark-bg)) var(--_parallax-tint, 72%), transparent);
}

/* aside: the tag gives the top-left corner to a stage indicator there */
:is(#slide-content, .print-slide-container):has(> .stage-pos-top-left) > .slide-aside-tag {
  left: auto;
  right: 2rem;
}

/* The confidential ribbon keeps its corner: a stage indicator or the aside
   tag there moves along the top edge, clear of it */
:is(#slide-content, .print-slide-container):has(> .ribbon-top-right) > .stage-pos-top-right {
  right: calc(var(--ribbon-size, 9rem) + 0.5rem);
}
:is(#slide-content, .print-slide-container):has(> .slide-ribbon) > .stage-pos-top {
  max-width: calc(100% - 2 * var(--ribbon-size, 9rem) - 1rem);
}
:is(#slide-content, .print-slide-container):has(> .ribbon-top-left) > .stage-pos-top-left {
  left: calc(var(--ribbon-size, 9rem) + 0.5rem);
}
:is(#slide-content, .print-slide-container):has(> .ribbon-top-left) > .slide-aside-tag {
  left: calc(var(--ribbon-size, 9rem) + 0.5rem);
}
:is(#slide-content, .print-slide-container):has(> .ribbon-top-left):has(> .stage-pos-top-left) > .slide-aside-tag {
  left: auto;
  right: 2rem;
}
</style>

<style scoped>
/* wip: a draft watermark. Variables: --wip-color */
.slide-wip {
  position: absolute;
  inset: 0;
  z-index: 150;
  display: grid;
  place-items: center;
  overflow: hidden;
  pointer-events: none;
}
.slide-wip span {
  rotate: -24deg;
  padding: 0.1em 0.6em;
  border: 6px solid currentColor;
  border-radius: 12px;
  color: color-mix(in srgb, var(--wip-color, var(--one-dark-red)) 22%, transparent);
  font-size: 7rem;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  white-space: nowrap;
}

/* aside. Theme variables: --aside-color, --aside-rail-width */
.slide-aside-rail {
  position: fixed;
  top: 0;
  bottom: 0;
  left: 0;
  width: var(--aside-rail-width, 4px);
  background: var(--aside-color, linear-gradient(180deg, var(--primary-400), var(--primary-600, var(--primary-500))));
  z-index: 10;
  pointer-events: none;
}

.slide-aside-tag {
  position: fixed;
  top: 0;
  left: calc(var(--aside-rail-width, 4px) + 0.5rem);
  padding: 0.05rem 0.45rem;
  border-radius: 0 0 4px 4px;
  font-family: var(--font-mono);
  font-size: 0.55rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--primary-400);
  background: color-mix(in srgb, var(--primary-400) 14%, transparent);
  border: 1px solid color-mix(in srgb, var(--primary-400) 35%, transparent);
  border-top: 0;
  z-index: 10;
  pointer-events: none;
}

/* Theme variables: --page-number-size/-color/-right/-bottom */
.slide-indicator {
  position: fixed;
  right: var(--page-number-right, 2rem);
  bottom: var(--page-number-bottom, 1.5rem);
  font-family: var(--font-mono);
  font-size: var(--page-number-size, 0.75rem);
  color: var(--page-number-color, var(--text-muted));
  letter-spacing: 0.05em;
  opacity: 0.7;
  z-index: 10;
  pointer-events: none;
  transition: opacity var(--transition-fast);
}

/* Theme variables: --footer-size, --footer-color, --footer-left, --footer-bottom,
   --footer-logo-height */
.slide-footer {
  position: fixed;
  left: var(--footer-left, 2rem);
  bottom: var(--footer-bottom, 1.5rem);
  max-width: 70%;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: var(--footer-size, 0.75rem);
  color: var(--footer-color, var(--text-muted));
  letter-spacing: 0.02em;
  opacity: 0.7;
  z-index: 10;
  pointer-events: none;
}

/* A long line ends in "…" rather than running into the page number */
.slide-footer-text {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.slide-footer-logo {
  flex: none;
  height: var(--footer-logo-height, 1rem);
  width: auto;
}
</style>
