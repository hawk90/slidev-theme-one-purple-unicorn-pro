<template>
  <!-- Slidev renders this in every copy of a slide. The shown one is fitted by
       global-bottom.vue; this fits the previews: the overviews, and the
       presenter's next slide -->
  <span v-if="isPreview" ref="marker" hidden />
</template>

<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { configs, useSlideContext } from '@slidev/client'
import { fitReserveOf, footerOf, hasPageNumber, ideOf, isFitted } from './utils/fit-rule'
import { headmatterOf, ownFrontmatter } from './utils/frontmatter'
import { usePreviewFit } from './utils/slide-fit'

const { $renderContext, $route } = useSlideContext()
const headmatter = headmatterOf(configs)
const slide = $route?.meta.slide
const own = ownFrontmatter(slide)
const layout = String($route?.meta.layout ?? ($route?.no === 1 ? 'cover' : 'default'))

const isPreview = ['overview', 'previewNext'].includes($renderContext.value) && isFitted(slide, headmatter)
const marker = useTemplateRef<HTMLElement>('marker')
if (isPreview)
  usePreviewFit(marker, `slide ${$route?.no}`, fitReserveOf(ideOf(own, headmatter), footerOf(own, headmatter, layout), hasPageNumber(own, headmatter, layout)))
</script>
