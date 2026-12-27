// Authoring aids:
// - a layout guide (safe area, 12 columns, center lines) on `shift+l` or the
//   nav bar's button; never in exports;
// - dev only: a slide whose content runs past its bottom gets a red outline
//   and one console warning (slides with `fit` shrink instead);
// - a picture that fails to load shows the path it expected;
// - `wip: true` (or a label) on a slide, or in the headmatter for all of
//   them, puts a draft watermark across it (exports too: it is a draft).

import { isOff } from './frontmatter.ts'
import type { Ref } from 'vue'
import { ref, watch } from 'vue'

export const layoutGuide = ref(false)
export const toggleLayoutGuide = () => { layoutGuide.value = !layoutGuide.value }

/** The watermark's text for a slide's `wip` (its own, else the deck's), or '' */
export function wipLabel(own: unknown, deck: unknown): string {
  const v = own === undefined ? deck : own
  if (v == null || isOff(v)) return ''
  if (typeof v === 'string' && v.trim() && v !== 'true') return v.trim()
  return 'WIP'
}

function markMissing(img: HTMLImageElement) {
  if (!img.closest('.slidev-page') || img.classList.contains('asset-missing')) return
  const src = img.getAttribute('src') ?? ''
  if (!src || src.startsWith('data:')) return
  img.classList.add('asset-missing')
  const note = document.createElement('span')
  note.className = 'asset-missing-note'
  note.textContent = `missing: ${src}`
  img.before(note)
  console.warn(`[theme] missing asset: ${src}`)
}

/** The picture is there after all (its path was corrected) */
function unmarkMissing(img: HTMLImageElement) {
  if (!img.classList.contains('asset-missing')) return
  img.classList.remove('asset-missing')
  if (img.previousElementSibling?.classList.contains('asset-missing-note')) img.previousElementSibling.remove()
}

const failed = (img: HTMLImageElement) => img.complete && img.naturalWidth === 0 && !!img.getAttribute('src')

/**
 * Pictures that fail to load: a box naming the path, in their place. Those
 * that failed before this started are found as their slide shows.
 */
export function watchMissingAssets(currentPage: Ref<number>): () => void {
  const onError = (e: Event) => { if (e.target instanceof HTMLImageElement) markMissing(e.target) }
  const onLoad = (e: Event) => { if (e.target instanceof HTMLImageElement) unmarkMissing(e.target) }
  const sweep = () => document.querySelectorAll<HTMLImageElement>('.slidev-page img:not(.asset-missing)').forEach(img => failed(img) && markMissing(img))
  document.addEventListener('error', onError, true)
  document.addEventListener('load', onLoad, true)
  sweep()
  let timer: ReturnType<typeof setTimeout> | undefined
  const stopPage = watch(currentPage, () => { clearTimeout(timer); timer = setTimeout(sweep, 600) })
  return () => {
    stopPage()
    clearTimeout(timer)
    document.removeEventListener('error', onError, true)
    document.removeEventListener('load', onLoad, true)
  }
}
