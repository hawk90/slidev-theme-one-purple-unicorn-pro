<template>
  <!-- confidential: a band across a top corner (shown in exports too) -->
  <div
    class="slide-ribbon slide-chrome"
    :class="`ribbon-${ribbon.position}`"
    :style="{ '--_ribbon-label-scale': ribbon.labelScale, '--_ribbon-company-scale': ribbon.companyScale }"
  >
    <div class="slide-ribbon-band">
      <span class="slide-ribbon-label">{{ ribbon.label }}</span>
      <span v-if="ribbon.company" class="slide-ribbon-company">{{ ribbon.company }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Ribbon } from '../../utils/ribbon'

defineProps<{ ribbon: Ribbon }>()
</script>

<style scoped>
/* Theme variables: --ribbon-color, --ribbon-text-color,
   --ribbon-size (the corner square), --ribbon-font-size */
.slide-ribbon {
  position: fixed;
  top: 0;
  width: var(--ribbon-size, 9rem);
  height: var(--ribbon-size, 9rem);
  overflow: hidden;
  z-index: 20;
  pointer-events: none;
}

.ribbon-top-right { right: 0; }
.ribbon-top-left { left: 0; }

/* The band's center line crosses the corner's diagonal 0.38 of the square in
   from each edge: about 10rem of band shows, enough for 13 label characters */
.slide-ribbon-band {
  position: absolute;
  top: calc(var(--ribbon-size, 9rem) * 0.38);
  width: calc(var(--ribbon-size, 9rem) * 1.6);
  padding: 0.2rem 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.15;
  background: var(--ribbon-color, var(--one-dark-red));
  color: var(--ribbon-text-color, var(--on-red));
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
  white-space: nowrap;
}

.ribbon-top-right .slide-ribbon-band {
  right: calc(var(--ribbon-size, 9rem) * 0.38);
  transform: translate(50%, -50%) rotate(45deg);
}

.ribbon-top-left .slide-ribbon-band {
  left: calc(var(--ribbon-size, 9rem) * 0.38);
  transform: translate(-50%, -50%) rotate(-45deg);
}

.slide-ribbon-label,
.slide-ribbon-company {
  max-width: calc(var(--ribbon-size, 9rem) * 0.95);
  overflow: hidden;
  text-overflow: ellipsis;
}

.slide-ribbon-label {
  font-size: calc(var(--ribbon-font-size, 0.8rem) * var(--_ribbon-label-scale, 1));
  font-weight: 800;
  letter-spacing: 0.12em;
}

.slide-ribbon-company {
  font-size: calc(var(--ribbon-font-size, 0.8rem) * 0.7 * var(--_ribbon-company-scale, 1));
  font-weight: 600;
  letter-spacing: 0.04em;
  opacity: 0.9;
}
</style>
