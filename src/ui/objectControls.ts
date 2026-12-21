export function el<K extends keyof HTMLElementTagNameMap>(tag: K, parent: HTMLElement, text = '') {
  const node = document.createElement(tag)
  node.textContent = text
  parent.append(node)
  return node
}
export function button(parent: HTMLElement, label: string, action: () => void) {
  const b = el('button', parent, label)
  b.type = 'button'
  b.onclick = action
  return b
}
export function describe(field: HTMLElement, label: string) {
  field.title = label
  field.setAttribute('aria-description', label)
  field.setAttribute('aria-label', label)
}
export function section(parent: HTMLElement, title: string, open = false) {
  const details = el('details', parent)
  el('summary', details, title)
  details.open = open
  return details
}
