/**
 * Follows a drag that starts with `down`: `move` with each new position until
 * the pointer is released, or the drag is taken away (a touch gesture, another
 * window). Only the main button drags.
 */
export function followDrag(down: PointerEvent, move: (e: PointerEvent) => void) {
  if (down.button !== 0) return
  const over = new AbortController()
  const { signal } = over
  const own = (e: PointerEvent) => e.pointerId === down.pointerId
  window.addEventListener('pointermove', (e) => { if (own(e)) move(e) }, { signal })
  for (const end of ['pointerup', 'pointercancel'] as const)
    window.addEventListener(end, (e) => { if (own(e)) over.abort() }, { signal })
  window.addEventListener('blur', () => over.abort(), { signal })
}

/** After a mouse click the control gives the focus back, so the arrows and
 *  space keep driving the slides; used from the keyboard it keeps it. */
export function releaseMouseFocus(e: MouseEvent) {
  if (e.detail > 0) (e.currentTarget as HTMLElement).blur()
}
