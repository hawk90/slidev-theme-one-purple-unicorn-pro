<template>
  <!-- One word or number as wide as the slide: the `# ` title, a line of it at
       a time. `image` shows a picture inside the letters. Text under the title
       is a caption -->
  <div ref="root" class="slidev-layout poster slide-bare slide-bg-host" :class="{ 'slide-dark': dark }">
    <SlideBackground />
    <slot />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { resolveAssetUrl } from '@slidev/client'
import SlideBackground from '../components/internal/SlideBackground.vue'
import { isMoving } from '../utils/animations'
import { onResize } from '../utils/element-size'
import { fillWithImage } from '../utils/image-text'

const props = defineProps({
  /** A picture inside the letters */
  image: { type: String, default: '' },
  /** On the dark background in light mode too, as the other emphasis slides */
  dark: { type: Boolean, default: true },
})

const root = ref<HTMLElement>()
const LEAST = 48 // px, under however long a caption
let picture: HTMLImageElement | undefined
let clean = () => {}

/** As large as the width takes, and the height leaves room for */
function fit() {
  const el = root.value
  const title = el?.querySelector<HTMLElement>('h1')
  if (!el || !title || !el.offsetWidth) return
  clean()
  const s = getComputedStyle(el)
  const px = (v: string) => Number.parseFloat(v) || 0
  const width = el.clientWidth - px(s.paddingLeft) - px(s.paddingRight)
  const height = el.clientHeight - px(s.paddingTop) - px(s.paddingBottom)
  const others = [...el.children].filter((c): c is HTMLElement => c instanceof HTMLElement && c !== title && getComputedStyle(c).position !== 'absolute')
    .reduce((sum, c) => sum + c.offsetHeight + px(getComputedStyle(c).marginTop) + px(getComputedStyle(c).marginBottom), 0)
  title.style.setProperty('--_size', '100px')
  const scale = Math.min(width / title.offsetWidth, Math.max(LEAST / 100, (height - others) / title.offsetHeight))
  title.style.setProperty('--_size', `${Math.floor(1000 * scale) / 10}px`)
  if (picture?.naturalWidth) clean = fillWithImage(title, picture)
}

/** Again when a word or number of the title has changed, once that is over */
async function refit() {
  const moving = root.value?.querySelector('h1')?.getAnimations({ subtree: true }).filter(isMoving) ?? []
  await Promise.allSettled(moving.map(a => a.finished))
  fit()
}
onResize(() => [root.value, root.value?.querySelector('h1')], refit)

onMounted(async () => {
  if (props.image) {
    picture = new Image()
    picture.onload = fit
    picture.src = resolveAssetUrl(props.image)
  }
  await document.fonts.ready
  fit()
})
onBeforeUnmount(() => clean())
</script>

<style scoped>
/* Variables: --poster-weight, --poster-gradient, --poster-padding */
.poster {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--poster-padding, 2.5rem 3rem 3.5rem);
  text-align: center;
}

.poster :deep(h1) {
  width: max-content;
  margin: 0;
  font-size: var(--_size, 8rem);
  font-weight: var(--poster-weight, 700);
  line-height: 1.12;
  letter-spacing: -0.03em;
  white-space: nowrap;
  text-wrap: nowrap;
  background-image: var(--poster-gradient, var(--cover-h1-gradient)); /* gradient text: gradients.css */
}

.poster :deep(h1 ~ p) {
  margin: 0.5rem 0 0;
  font-size: 1.35rem;
  color: var(--text-secondary);
}
</style>
