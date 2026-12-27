// Remembers what a step changes in the document, so that it can be undone.

/** Each attribute's value before its first change, and the nodes added */
const attributes = new Map<Element, Map<string, string | null>>()
const added: Node[] = []

function note({ type, target, addedNodes, attributeName, oldValue }: MutationRecord) {
  if (type === 'childList') {
    added.push(...addedNodes)
    return
  }
  const el = target as Element
  const before = attributes.get(el) ?? attributes.set(el, new Map()).get(el)!
  if (!before.has(attributeName!)) before.set(attributeName!, oldValue)
}

/** Run a (synchronous) step and remember its changes, also when it fails */
export function record(step: () => void) {
  const recorder = new MutationObserver(() => {})
  recorder.observe(document.body, { subtree: true, childList: true, attributes: true, attributeOldValue: true })
  try {
    step()
  }
  finally {
    recorder.takeRecords().forEach(note)
    recorder.disconnect()
  }
}

/** Put the document back as it was before the first recorded step */
export function undoAll() {
  for (const node of added.reverse()) node.parentNode?.removeChild(node)
  added.length = 0
  for (const [el, before] of attributes) {
    for (const [name, value] of before) {
      if (value === null) el.removeAttribute(name)
      else el.setAttribute(name, value)
    }
  }
  attributes.clear()
}
