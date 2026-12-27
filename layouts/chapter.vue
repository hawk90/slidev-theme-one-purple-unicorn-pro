<template>
  <!-- Between two chapters: the number, the title (`# `), and where in the talk
       this is. The chapters are the deck's sections: every `layout: chapter`
       and `layout: section` slide, and slides with `chapter: "Name"` -->
  <div class="slidev-layout chapter slide-dark slide-bare slide-bg-host">
    <SlideBackground />
    <div class="chapter-main">
      <p class="chapter-no" aria-hidden="true"><span class="anim-fade-up">{{ String(shownNo).padStart(2, '0') }}</span></p>
      <div class="chapter-text anim-fade-up"><slot /></div>
    </div>
    <ol v-if="shown.length > 1" class="chapter-list anim-fade-in" :start="from + 1" aria-label="Chapters">
      <li v-for="(title, i) in shown" :key="i" :class="{ 'chapter-done': from + i < index, 'chapter-now': from + i === index }" :aria-current="from + i === index ? 'step' : undefined">
        {{ title }}
      </li>
    </ol>
    <div v-if="stages.length > 1" class="chapter-track anim-fade-in" aria-hidden="true">
      <i v-for="(_, i) in stages" :key="i" :class="{ 'chapter-passed': i < index, 'chapter-here': i === index }" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useNav, useSlideContext } from '@slidev/client'
import SlideBackground from '../components/internal/SlideBackground.vue'
import { autoStageIndex, autoStages, sectionSlides } from '../utils/stages'

const props = defineProps({
  /** Another number than its place among the chapters */
  number: { type: [Number, String], default: undefined },
})

const { slides } = useNav()
const { $page } = useSlideContext()
const sections = computed(() => autoStages(sectionSlides(slides.value)))
const stages = computed(() => sections.value.stages)
const index = computed(() => autoStageIndex(sections.value.starts, $page.value))
const shownNo = computed(() => props.number ?? Math.max(1, index.value + 1))

// A long talk: the chapters around this one
const ROOM = 7
const from = computed(() => Math.max(0, Math.min(index.value - 3, stages.value.length - ROOM)))
const shown = computed(() => stages.value.slice(from.value, from.value + ROOM))
</script>

<style scoped>
/* Variables: --chapter-no-size, --chapter-title-size */
.chapter {
  display: grid;
  grid-template: minmax(0, 1fr) auto / minmax(0, 1fr) auto;
  gap: 1.5rem 3.5rem;
  align-items: center;
  padding: 3rem 4rem 2.75rem;
}

.chapter-no {
  margin: 0;
  overflow: hidden;
  font-size: var(--chapter-no-size, 6.5rem);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.05;
  letter-spacing: -0.04em;
  color: var(--primary-400);
}
/* it comes up from behind its line, the title after it, then where we are */
.chapter-no > span {
  --anim-distance: 100%;
  --anim-duration: calc(var(--motion-base) * 1.75);

  display: inline-block;
}
.chapter-text { --anim-delay: 0.15s; }
:is(.chapter-list, .chapter-track) { --anim-delay: 0.35s; }

.chapter-text :deep(h1) {
  margin: 0.25rem 0 0;
  font-size: var(--chapter-title-size, 2.75rem);
  font-weight: 700;
  line-height: 1.2;
}
.chapter-text :deep(p) {
  margin: 0.9rem 0 0;
  font-size: 1.15rem;
  color: var(--text-secondary);
}

.chapter-list {
  max-width: 17rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.95rem;
  line-height: 1.35;
}
.chapter-list li {
  margin: 0;
  padding: 0.4rem 0 0.4rem 1rem;
  border-left: 2px solid var(--border-default);
  color: var(--text-secondary);
}
.chapter-list .chapter-now {
  border-color: var(--primary-400);
  font-weight: 700;
  color: var(--text-primary);
}

.chapter-track {
  grid-column: 1 / -1;
  display: flex;
  gap: 0.4rem;
}
.chapter-track i {
  flex: 1;
  height: 4px;
  border-radius: 2px;
  background: var(--border-default);
}
.chapter-track .chapter-passed { background: color-mix(in srgb, var(--primary-400) 45%, transparent); }
.chapter-track .chapter-here { background: var(--primary-400); }
</style>
