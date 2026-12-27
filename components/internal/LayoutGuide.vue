<template>
  <!-- shift+l / the nav button: the content's safe area (the layouts'
       padding), 12 columns and the center lines -->
  <div class="layout-guide slide-chrome" aria-hidden="true">
    <div class="layout-guide-safe" />
    <div class="layout-guide-cols"><span v-for="i in 12" :key="i" /></div>
    <div class="layout-guide-center-x" />
    <div class="layout-guide-center-y" />
  </div>
</template>

<style scoped>
.layout-guide {
  position: absolute;
  inset: 0;
  z-index: 400;
  pointer-events: none;
  --_guide: rgba(0, 200, 255, 0.55);
  --_guide-column: rgba(0, 200, 255, 0.07);
}
.layout-guide-safe {
  position: absolute;
  inset: 70px var(--slide-padding-x, 30px) 20px;
  border: 1px dashed var(--_guide);
}
.layout-guide-cols {
  position: absolute;
  inset: 70px var(--slide-padding-x, 30px) 20px;
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 16px;
}
.layout-guide-cols span { background: var(--_guide-column); }
.layout-guide-center-x,
.layout-guide-center-y {
  position: absolute;
  background: var(--_guide);
}
.layout-guide-center-x { left: 50%; top: 0; bottom: 0; width: 1px; }
.layout-guide-center-y { top: 50%; left: 0; right: 0; height: 1px; }
</style>
