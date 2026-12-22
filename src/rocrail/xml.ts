import { t } from '../i18n'
export function parse(s: string) {
  if (/<!DOCTYPE/i.test(s)) throw Error(t('doctype'))
  const d = new DOMParser().parseFromString(s, 'application/xml')
  if (d.documentElement.tagName !== 'plan' || d.querySelector('parsererror'))
    throw Error(t('invalidPlan'))
  return d
}
export function equalXML(a: Node, b: Node) {
  if (a.isEqualNode(b)) return true
  // Removing an element can leave adjacent indentation nodes. XML parsing
  // merges them. Normalize copies only, keeping every character and comment.
  const left = a.cloneNode(true),
    right = b.cloneNode(true)
  left.normalize()
  right.normalize()
  return left.isEqualNode(right)
}
// Indent only Rocrail structures with element-only content. Unknown extension
// subtrees may give whitespace meaning even when they only contain elements.
const planContainers = new Set(
  (
    'plan bk fb sw sg tk co dec st ac vr link location sc tx sb tt lc car operator tour waybill ' +
    'scentry actionctrl track section booster route blockgroup schedule'
  ).split(' '),
)
export function formatPlanXML(checked: string) {
  // Some browser serializers retain the declaration on imported documents.
  // Emit a single UTF-8 header even after repeated export and reimport.
  const copy = parse(checked.replace(/^<\?xml\s[^?]*\?>/, ''))
  function indent(element: Element, pad: string) {
    if (element.namespaceURI || element.getAttribute('xml:space') === 'preserve') return
    const name = element.tagName
    if (
      !planContainers.has(name) &&
      !(name.endsWith('list') && planContainers.has(name.slice(0, -4)))
    )
      return
    const children = [...element.childNodes]
    if (
      !children.length ||
      children.some(
        (n) => n.nodeType === 4 || (n.nodeType === 3 && /[^\t\r\n ]/.test(n.nodeValue ?? '')),
      )
    )
      return
    const entries = children.filter((n) => n.nodeType !== 3)
    if (!entries.length) return
    const inner = pad + '  '
    for (const n of children) if (n.nodeType === 3) element.removeChild(n)
    for (const child of entries) {
      element.insertBefore(copy.createTextNode('\n' + inner), child)
      if (child.nodeType === 1) indent(child as Element, inner)
    }
    element.appendChild(copy.createTextNode('\n' + pad))
  }
  indent(copy.documentElement, '')
  const result =
    '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(copy) + '\n'
  if (!equalXML(parse(result), copy)) throw Error(t('invalidExport'))
  return result
}
export function serializeChecked(source: XMLDocument) {
  const data = new XMLSerializer().serializeToString(source)
  if (!equalXML(parse(data), source)) throw Error(t('invalidExport'))
  return data
}
