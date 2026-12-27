<template>
  <!-- The bar at the slide's bottom edge, with the pace marker on it -->
  <div class="progress-bar slide-chrome">
    <div class="progress-fill" :style="{ scale: `${progress / 100} 1` }" />
    <div v-if="mark" ref="marker" class="progress-pace" :class="`pace-${mark.state}`" />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { usePaceMarker } from '../../utils/pace-marker'

const props = defineProps<{ progress: number, pace: boolean }>()

const marker = ref<HTMLElement>()
const mark = usePaceMarker(marker, () => props.pace, () => props.progress)
</script>

<style scoped>
/* Theme variables: --progress-height, --progress-track, --progress-color,
   --progress-glow */
.progress-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  width: 100%;
  height: var(--progress-height, 3px);
  background: var(--progress-track, var(--_progress-track-default, rgba(255, 255, 255, 0.06)));
  z-index: 100;
  pointer-events: none;
  container-type: inline-size; /* the pace marker moves in its width (cqw) */
}

.progress-fill {
  height: 100%;
  background: var(--progress-color, var(--gradient-primary));
  border-radius: 0 2px 2px 0;
  /* full width, scaled to the progress: no layout on each slide */
  transform-origin: left;
  transition: scale var(--transition-slow);
  box-shadow: var(--progress-glow, 0 0 8px color-mix(in srgb, var(--_root-primary-400, #c678dd) 40%, transparent));
}

/* The pace marker: a short upright tick on the bar where the time is.
   Theme variables: --pace-on-color, --pace-behind-color, --pace-late-color */
.progress-pace {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 3px;
  height: calc(var(--progress-height, 3px) + 6px);
  margin-left: -1.5px;
  border-radius: 2px 2px 0 0;
  background: var(--_pace-color);
  box-shadow: 0 0 6px var(--_pace-color);
  transition: background var(--transition-base);
}

.pace-on { --_pace-color: var(--pace-on-color, var(--one-dark-green)); }
.pace-behind { --_pace-color: var(--pace-behind-color, var(--one-dark-yellow)); }
.pace-late { --_pace-color: var(--pace-late-color, var(--one-dark-red)); }
</style>
