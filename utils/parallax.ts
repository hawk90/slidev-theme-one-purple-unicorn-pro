// parallax: /wide.jpg (headmatter): the image sits behind the slides, its
// position following the page through the slides that show it (the whole
// deck, or a run of slides with their own), so it drifts on each step.
// parallaxTint (0.72) is how much of each slide's own background stays over
// it, which keeps text readable; a slide's own `parallax: false` keeps its
// opaque background, and its own image shows on that slide only.

import type { Ref } from 'vue'
import type { SlideRoute } from '@slidev/types'
import { computed } from 'vue'
import { resolveAssetUrl } from '@slidev/client'
import { opacityOf, parallaxProgress } from './background'
import type { Info } from './frontmatter'
import { isOff, ownFrontmatter } from './frontmatter'

const text = (v: unknown) => typeof v === 'string' ? v.trim() : ''

/** The image layer's style on the current slide; null where it has none */
export function useParallax(slides: Ref<SlideRoute[]>, currentPage: Ref<number>, headmatter: Info) {
  const srcs = computed(() => slides.value.map((r) => {
    const own = ownFrontmatter(r.meta?.slide).parallax
    return isOff(own) ? null : text(own) || text(headmatter.parallax) || null
  }))
  return computed(() => {
    const index = currentPage.value - 1
    const src = srcs.value[index]
    if (!src) return null
    return {
      'backgroundImage': `url("${resolveAssetUrl(src)}")`,
      '--_parallax-p': parallaxProgress(srcs.value, index),
      '--parallax-tint': `${Math.round((opacityOf(headmatter.parallaxTint) ?? 0.72) * 100)}%`,
    }
  })
}
