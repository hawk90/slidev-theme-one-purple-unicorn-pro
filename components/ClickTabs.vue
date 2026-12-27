<template>
  <!-- Tabs whose pane changes on each click: one window, several versions
       (kernel v1 / v2 / v3, C++ / Python). It looks like a code group
       (styles/code-theme.css) and claims its clicks from the slide, so the
       slide's click count includes them, as with <v-clicks>. -->
  <div class="slidev-code-group click-tabs" :style="{ '--_tabs': tabs.length }">
    <div ref="bar" class="slidev-code-group-tabs click-tabs-bar" :class="{ 'click-tabs-placed': line }" role="tablist">
      <button
        v-for="(tab, i) in tabs"
        :key="`ct-${i}`"
        type="button"
        role="tab"
        class="click-tab"
        :class="{ 'click-tab-active': i === active }"
        :aria-selected="i === active"
        @click="pick($event, i)"
        @keydown.space.stop
      >
        <span>{{ tab }}</span>
      </button>
      <span v-if="line" class="click-tabs-line" :class="{ 'click-tabs-glide': gliding }" :style="line" aria-hidden="true" />
    </div>
    <!-- every pane in the same cell, so the window is as tall as the tallest
         and doesn't jump between steps -->
    <div class="click-tabs-panes">
      <template v-for="(tab, i) in tabs" :key="`cp-${i}`">
        <span v-if="stepping" hidden @vue:mounted="mark(i)" />
        <div
          class="click-tabs-pane"
          :class="{ 'click-tabs-pane-active': i === active }"
          role="tabpanel"
          :aria-hidden="i !== active"
        >
          <slot :name="`tab${i + 1}`" />
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useClickParts } from '../utils/click-steps'
import { releaseMouseFocus } from '../utils/pointer'

const props = defineProps({
  /** The tab labels; the panes are the slots tab1, tab2, … in this order */
  tabs: { type: Array as () => string[], required: true },
  /** false: no clicks, the tabs switch on a click of their own */
  steps: { type: Boolean, default: true },
  /** The tab shown first (1-based), without steps */
  active: { type: [Number, String], default: 1 },
})

// The first tab shows from the start, then one click per further tab
const { part, mark, inSlide, goTo, settled } = useClickParts()
const stepping = props.steps && inSlide
const own = ref(Math.max(0, Number(props.active) - 1))
const active = computed(() => stepping ? part.value : Math.min(own.value, props.tabs.length - 1))

// The underline's place, measured (tabs are as wide as their labels). It
// glides when the tab changes; anything else that moves the tabs (the slide
// coming on screen, a font loading) puts it there at once.
const bar = ref<HTMLElement>()
const line = ref<{ width: string, translate: string }>()
const gliding = ref(false)
function place(glide: boolean) {
  const tab = bar.value?.querySelectorAll<HTMLElement>('.click-tab')[active.value]
  if (!tab?.offsetWidth) return // hidden: measured when it shows
  const pad = Number.parseFloat(getComputedStyle(tab).paddingLeft) || 0
  gliding.value = glide
  line.value = {
    width: `${tab.offsetWidth - 2 * pad}px`,
    translate: `${tab.offsetLeft + pad}px ${tab.offsetTop + tab.offsetHeight - 2}px`,
  }
}
watch(active, () => place(settled.value), { flush: 'post' })
let sizes: ResizeObserver | undefined
onMounted(async () => {
  await nextTick() // the tab of the click the slide opens at
  if (!bar.value) return
  place(false)
  sizes = new ResizeObserver(() => place(false))
  bar.value.querySelectorAll('.click-tab').forEach(t => sizes!.observe(t))
})
onBeforeUnmount(() => sizes?.disconnect())

// A click on a tab goes to its step (the slide's click count follows), or
// just shows it without steps
function pick(event: MouseEvent, i: number) {
  releaseMouseFocus(event)
  if (stepping) goTo(i)
  else own.value = i
}
</script>

<style scoped>
/* Variables: --click-tabs-active (the underline), --click-tabs-pane-padding
   (around a pane that isn't a code block) */
.click-tabs {
  margin: 0.75rem 0;
}

.click-tabs-bar {
  position: relative;
  display: flex;
  align-items: center;
}

.click-tab {
  position: relative;
  /* names share the bar: a short one stays whole, a long one ends in "…" */
  min-width: min(4rem, 100% / var(--_tabs));
  overflow-wrap: anywhere;
  padding: 0.45rem 0.5rem;
  background: none;
  border: 0;
  font: inherit;
  color: var(--slidev-code-tab-text-color);
  cursor: pointer;
  line-height: 1em;
  transition: color var(--transition-fast);
}

.click-tab > span {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}

.click-tab:hover,
.click-tab-active {
  color: var(--slidev-code-tab-active-text-color);
}

.click-tabs-line,
.click-tabs-bar:not(.click-tabs-placed) .click-tab-active > span::after {
  position: absolute;
  height: 2px;
  border-radius: 1px;
  background: var(--click-tabs-active, var(--_root-primary-400, #c678dd));
}
/* until the tabs are measured */
.click-tabs-bar:not(.click-tabs-placed) .click-tab-active > span::after {
  content: '';
  left: 0.5rem;
  right: 0.5rem;
  bottom: 0;
}
.click-tabs-line {
  top: 0;
  left: 0;
  pointer-events: none;
}
.click-tabs-glide {
  transition: translate var(--motion-base, 0.4s) var(--motion-ease-move), width var(--motion-base, 0.4s) var(--motion-ease-move);
}

.click-tab:focus-visible {
  outline: 1px solid var(--click-tabs-active, var(--_root-primary-400, #c678dd));
  outline-offset: -2px;
  border-radius: 3px;
}

.click-tabs-panes {
  display: grid;
  color: var(--_root-text-primary, #abb2bf); /* on the window, dark in both modes */
}

.click-tabs-pane {
  grid-area: 1 / 1;
  visibility: hidden;
  opacity: 0;
  transition: opacity var(--motion-base, 0.4s) var(--motion-ease, ease);
}

.click-tabs-pane-active {
  visibility: visible;
  opacity: 1;
}

/* A code block inside is the window's body, not a window of its own */
.click-tabs-pane > :deep(.slidev-code-wrapper) {
  margin: 0 !important;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

.click-tabs-pane > :deep(:not(.slidev-code-wrapper)) {
  margin-inline: var(--click-tabs-pane-padding, 0.75rem);
}

/* Text in a pane, without a code block */
.click-tabs-pane:not(:has(> .slidev-code-wrapper)) { padding-block: 0.6rem; }
.click-tabs-pane:not(:has(> *)) { padding-inline: var(--click-tabs-pane-padding, 0.75rem); }
.click-tabs-pane > :deep(:is(p, ul, ol)) { color: inherit; }
</style>
