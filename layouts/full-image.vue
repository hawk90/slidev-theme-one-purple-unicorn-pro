<template>
  <div class="slidev-layout full-image slide-dark slide-bare">
    <FullBleed
      :image="image"
      :alt="alt"
      :stack="imageStack"
      :poster="poster"
      :background-size="backgroundSize"
      :background-position="backgroundPosition ?? position"
      :overlay="overlay"
      :align="align"
      :content-padding="padding"
    >
      <slot />
    </FullBleed>
  </div>
</template>

<script setup lang="ts">
import type { CSSProperties, PropType } from 'vue'
import FullBleed from '../components/internal/FullBleed.vue'

defineProps({
  // An image or a video (.mp4, .webm …), or a list of up to three
  image: { type: [String, Array], required: true },
  // Several: side by side (row, default) or stacked (column)
  imageStack: { type: String, default: 'row' },
  // A video's poster: before it plays, and in exports
  poster: { type: String, default: '' },
  // What the picture shows, for screen readers (empty: decoration)
  alt: { type: String, default: '' },
  backgroundSize: { type: String, default: 'cover' },
  overlay: { type: String, default: 'rgba(0, 0, 0, 0.55)' },
  position: { type: String, default: 'center' },
  // Same name as in full-split; `position` is kept for existing decks
  backgroundPosition: { type: String, default: undefined },
  align: { type: String as PropType<CSSProperties['textAlign']>, default: 'center' },
  padding: { type: String, default: '3rem' },
})
</script>

<style scoped>
.full-image :deep(h1) {
  font-size: 3rem;
  font-weight: 900;
  color: white;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.5);
}

.full-image :deep(h2) {
  font-size: 1.5rem;
  color: rgba(255, 255, 255, 0.9);
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.4);
}

.full-image :deep(p) {
  font-size: 1.15rem;
  color: rgba(255, 255, 255, 0.85);
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.3);
}
</style>
