// A lightbox: a click on an image opens it full screen; on a link marked
// `.preview` (or data-preview), the linked page opens in a frame instead of a
// new tab. A click, Esc or the ✕ closes it, and so does going to another slide; while it's open, the keys don't
// reach the slides. Which images: those with class `lightbox`, or every image
// on the slides with `lightbox: true` in the headmatter (not the logo or a
// QR code).

import type { Ref } from 'vue'
import { watch } from 'vue'
import { SLIDESHOW_ID } from './slidev-dom'

const SKIP = '.slide-footer-logo, .qr-code img, .person-avatar, .team-avatar, .speech-avatar, .no-lightbox'

const PREVIEW_LINK = 'a.preview, a[data-preview]'

interface Preview { content: HTMLElement, label: string }

function pagePreview(link: HTMLAnchorElement): Preview {
  const label = link.textContent?.trim() || link.href
  return { content: Object.assign(document.createElement('iframe'), { className: 'lightbox-frame', src: link.dataset.preview || link.href, title: label }), label }
}

function imagePreview({ currentSrc, src, alt }: HTMLImageElement): Preview {
  return { content: Object.assign(document.createElement('img'), { className: 'lightbox-img', src: currentSrc || src, alt }), label: alt || 'Image' }
}

/** What a click on `target` opens; undefined: nothing */
function previewOf(target: HTMLElement, all: boolean): Preview | undefined {
  const link = target.closest<HTMLAnchorElement>(PREVIEW_LINK)
  if (link?.href) return pagePreview(link)
  const opens = target instanceof HTMLImageElement && !target.closest(SKIP)
    && (all || target.classList.contains('lightbox')) && target.closest(`#${SLIDESHOW_ID}`)
  return opens ? imagePreview(target) : undefined
}

/** The overlay over the page; returns what closes it */
function showOverlay({ content, label }: Preview): () => void {
  const over = new AbortController()
  const overlay = Object.assign(document.createElement('div'), { className: 'lightbox-overlay', role: 'dialog', ariaModal: 'true', ariaLabel: label })
  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'lightbox-close', ariaLabel: 'Close', textContent: '✕' })
  const close = () => { overlay.remove(); over.abort() }
  overlay.append(content, button)
  overlay.addEventListener('click', (e) => { if (e.target !== content || content.tagName === 'IMG') close() })
  // capture: Esc closes, and no key moves the slides behind it
  document.addEventListener('keydown', (e) => {
    e.stopPropagation()
    if (e.metaKey || e.ctrlKey || e.altKey || /^F\d/.test(e.key)) return // the browser's own
    e.preventDefault()
    if (['Escape', 'Enter', ' '].includes(e.key)) close() // (the ✕ has the focus)
  }, { capture: true, signal: over.signal })
  document.body.append(overlay)
  button.focus()
  return close
}

export function watchLightbox(all: boolean, currentPage: Ref<number>): () => void {
  let close = () => {}
  const onClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement
    const preview = previewOf(target, all)
    if (!preview) return
    if (target.closest(PREVIEW_LINK)) e.preventDefault()
    e.stopPropagation()
    close()
    close = showOverlay(preview)
  }
  document.addEventListener('click', onClick, true)
  const stopPage = watch(currentPage, () => close())
  // a hint for the images that open
  document.documentElement.classList.toggle('lightbox-all', all)
  return () => {
    close()
    stopPage()
    document.removeEventListener('click', onClick, true)
    document.documentElement.classList.remove('lightbox-all')
  }
}
