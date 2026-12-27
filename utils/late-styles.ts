/** Runs `run` when styles arrive or change. A dev server, which `slidev export`
 *  is too, sends them as it compiles the slides, UnoCSS's in several goes: what
 *  was measured before is no longer right. Returns a stop */
export function onLateStyles(run: () => void): () => void {
  if (!import.meta.env.DEV) return () => {}
  const isStyle = (node: Node | null) => node instanceof HTMLStyleElement && 'viteDevId' in node.dataset
  const observer = new MutationObserver((changes) => {
    if (changes.some(({ target, addedNodes }) => [target, target.parentNode, ...addedNodes].some(isStyle))) run()
  })
  observer.observe(document.head, { subtree: true, childList: true, characterData: true })
  return () => observer.disconnect()
}
