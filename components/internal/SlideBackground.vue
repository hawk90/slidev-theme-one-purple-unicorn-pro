<template>
  <!-- A slide's own background, behind its content (the parent isolates it):
       `background` (image / color / gradient) with backgroundOpacity and
       backgroundFilter on this layer only, so the text stays sharp; a scrim
       over images; and a generated `bg:` pattern (utils/background.ts) -->
  <div v-if="image || pattern" class="slide-bg-layer" aria-hidden="true">
    <div v-if="image" class="slide-bg-image" :style="image" />
    <div v-if="pattern" class="slide-bg-pattern" :class="[`slide-bg-${pattern}`, { 'slide-bg-moving': moves }]" :style="{ maskImage: artOf(pattern) }" />
    <div v-if="scrim !== null" class="slide-bg-scrim" :style="{ '--_scrim': scrim }" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { resolveAssetUrl, useSlideContext } from '@slidev/client'
import { isOn } from '../../utils/frontmatter'
import { artOf } from '../../utils/bg-art'
import { backgroundKind, opacityOf, patternOf, scrimOf } from '../../utils/background'

const { $frontmatter } = useSlideContext()
const fm = computed(() => ($frontmatter ?? {}) as Record<string, unknown>)

const kind = computed(() => {
  const v = fm.value.background
  return typeof v === 'string' && v.trim() ? backgroundKind(v) : null
})

const image = computed(() => {
  const v = String(fm.value.background ?? '').trim()
  if (!kind.value) return null
  const style: Record<string, string> = {}
  if (kind.value === 'color') style.backgroundColor = v
  else if (kind.value === 'gradient') style.backgroundImage = v
  else style.backgroundImage = `url("${resolveAssetUrl(v)}")`
  const opacity = opacityOf(fm.value.backgroundOpacity)
  if (opacity !== null) style.opacity = String(opacity)
  const filter = fm.value.backgroundFilter
  if (typeof filter === 'string' && filter.trim()) style.filter = filter
  return style
})

const pattern = computed(() => patternOf(fm.value.bg))
const moves = computed(() => isOn(fm.value.bgMotion))
const scrim = computed(() => scrimOf(fm.value.backgroundScrim, kind.value))
</script>

<style>
/* Unscoped. The parent (CenteredSlide, the default layout) has the class
   slide-bg-host: its own stacking context, so z-index -1 stays above its
   background and below its content */
.slide-bg-host {
  position: relative;
  isolation: isolate;
}

.slide-bg-layer {
  position: absolute;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  pointer-events: none;
}

.slide-bg-layer > * {
  position: absolute;
  inset: 0;
}

.slide-bg-image {
  background-position: center;
  background-size: cover;
  background-repeat: no-repeat;
}

/* The scrim takes the slide's own background color, so dark text on a light
   slide and light text on a dark one both stay readable */
.slide-bg-scrim {
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--slide-bg, var(--dark-bg)) calc(var(--_scrim) * 85%), transparent),
    color-mix(in srgb, var(--slide-bg, var(--dark-bg)) calc(var(--_scrim) * 115%), transparent)
  );
}

/* Generated patterns, from the accent (follow themeConfig and light mode).
   Theme variables: --bg-pattern-a / -b / -c (colors), --bg-pattern-strength */
.slide-bg-pattern {
  --_a: var(--bg-pattern-a, var(--primary-400));
  --_b: var(--bg-pattern-b, var(--secondary-400, var(--one-dark-blue)));
  --_c: var(--bg-pattern-c, var(--one-dark-cyan));
  --_k: var(--bg-pattern-strength, 1);
}

.slide-bg-mesh {
  background:
    radial-gradient(at 12% 18%, color-mix(in srgb, var(--_a) calc(32% * var(--_k)), transparent) 0, transparent 50%),
    radial-gradient(at 88% 12%, color-mix(in srgb, var(--_b) calc(28% * var(--_k)), transparent) 0, transparent 48%),
    radial-gradient(at 80% 88%, color-mix(in srgb, var(--_c) calc(24% * var(--_k)), transparent) 0, transparent 52%),
    radial-gradient(at 18% 92%, color-mix(in srgb, var(--_a) calc(18% * var(--_k)), transparent) 0, transparent 45%);
}

.slide-bg-aurora {
  background:
    radial-gradient(ellipse 70% 40% at 25% 0%, color-mix(in srgb, var(--_c) calc(34% * var(--_k)), transparent), transparent 70%),
    radial-gradient(ellipse 60% 45% at 75% 5%, color-mix(in srgb, var(--_a) calc(36% * var(--_k)), transparent), transparent 70%),
    radial-gradient(ellipse 80% 35% at 50% 18%, color-mix(in srgb, var(--_b) calc(22% * var(--_k)), transparent), transparent 75%);
  filter: blur(18px);
  inset: -24px;
}

.slide-bg-grain {
  background:
    url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>"),
    linear-gradient(135deg, color-mix(in srgb, var(--_a) calc(16% * var(--_k)), transparent), color-mix(in srgb, var(--_b) calc(12% * var(--_k)), transparent));
  opacity: 0.5;
}

.slide-bg-dots {
  background-image: radial-gradient(color-mix(in srgb, var(--_a) calc(38% * var(--_k)), transparent) 1.2px, transparent 1.6px);
  background-size: 22px 22px;
  mask-image: radial-gradient(ellipse 85% 80% at 50% 50%, #000 40%, transparent 100%);
}

.slide-bg-grid {
  background-image:
    linear-gradient(color-mix(in srgb, var(--_a) calc(20% * var(--_k)), transparent) 1px, transparent 1px),
    linear-gradient(90deg, color-mix(in srgb, var(--_a) calc(20% * var(--_k)), transparent) 1px, transparent 1px);
  background-size: 36px 36px;
  background-position: center;
  mask-image: radial-gradient(ellipse 80% 75% at 50% 50%, #000 35%, transparent 100%);
}

/* Height lines of a map; halftone dots growing toward a corner: masks from
   utils/bg-art.ts */
.slide-bg-contours,
.slide-bg-halftone {
  background: linear-gradient(120deg, var(--_a), var(--_b));
  mask-size: cover;
  mask-position: center;
}
.slide-bg-contours { opacity: calc(0.26 * var(--_k)); }
.slide-bg-halftone { opacity: calc(0.2 * var(--_k)); }

/* Paper: a faint tooth, lit from the side, over a warm tint */
.slide-bg-paper {
  background-color: color-mix(in srgb, var(--one-dark-yellow) calc(6% * var(--_k)), transparent);
  background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='512' height='512'><filter id='f' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.09 0.11' numOctaves='4' seed='7' stitchTiles='stitch'/><feDiffuseLighting lighting-color='white' surfaceScale='0.9' diffuseConstant='1'><feDistantLight azimuth='45' elevation='60'/></feDiffuseLighting><feColorMatrix values='0 0 0 0 0.5  0 0 0 0 0.47  0 0 0 0 0.42  -1.5 0 0 0 1.42'/></filter><rect width='100%' height='100%' filter='url(%23f)'/></svg>");
  background-size: 340px;
  opacity: 0.6;
}
html.dark .slide-bg-paper,
.slide-dark .slide-bg-paper { opacity: 0.28; }

/* Light falling in from above the left corner, in shafts of uneven width */
.slide-bg-rays {
  --_ray-a: color-mix(in srgb, var(--_a) calc(30% * var(--_k)), transparent);
  --_ray-b: color-mix(in srgb, var(--_b) calc(26% * var(--_k)), transparent);

  inset: -48px;
  background:
    conic-gradient(from 90deg at 4% -22%,
      transparent 6deg, var(--_ray-a) 13deg, transparent 19deg, transparent 22deg, var(--_ray-b) 25deg, transparent 30deg,
      var(--_ray-a) 39deg, transparent 47deg, var(--_ray-b) 50deg, transparent 54deg, transparent 58deg, var(--_ray-a) 66deg, transparent 78deg),
    radial-gradient(circle at 4% -22%, var(--_ray-a), transparent 62%);
  filter: blur(9px);
  mask-image: radial-gradient(circle farthest-corner at 4% -22%, #000 8%, rgba(0, 0, 0, 0.55) 45%, transparent 96%);
  transform-origin: 4% -22%;
}

/* `bgMotion: true`: a slow drift, back and forth */
@media (prefers-reduced-motion: no-preference) {
  .slide-bg-moving {
    animation: slide-bg-drift var(--bg-motion-duration, 24s) ease-in-out infinite alternate;
  }
  .slide-bg-rays.slide-bg-moving { animation-name: slide-bg-sway; }
}
@keyframes slide-bg-drift {
  from { transform: scale(1.06) translate(-1.6%, -1%); }
  to { transform: scale(1.06) translate(1.6%, 1%); }
}
@keyframes slide-bg-sway {
  from { transform: rotate(-1.5deg) scale(1.08); }
  to { transform: rotate(2.5deg) scale(1.08); }
}
.print-mode .slide-bg-moving { animation: none; }
</style>
