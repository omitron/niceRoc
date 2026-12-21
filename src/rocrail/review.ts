import { t } from '../i18n'
import { equalXML, parse, serializeChecked } from './xml'

// Compare extension fields and unrecognised lists as well as editor-owned fields.
// Match siblings by ID plus occurrence so repeated IDs cannot hide a change.
export function xmlChanges(before: XMLDocument, after: XMLDocument) {
  const lines: string[] = []
  function children(root: Element) {
    const found = new Map<string, Element>()
    const counts = new Map<string, number>()
    for (const node of root.children) {
      const id =
        node.getAttribute('id') ?? (node.tagName === 'zlevel' ? node.getAttribute('z') : null)
      const base = node.tagName + (id === null ? '' : '[' + JSON.stringify(id) + ']')
      const n = (counts.get(base) ?? 0) + 1
      counts.set(base, n)
      found.set(base + '#' + n, node)
    }
    return found
  }
  function compare(a: Element, b: Element, path: string) {
    if (equalXML(a, b)) return
    for (const name of new Set([...a.getAttributeNames(), ...b.getAttributeNames()])) {
      const x = a.getAttribute(name),
        y = b.getAttribute(name)
      if (x !== y)
        lines.push(path + ' @' + name + '   ' + JSON.stringify(x) + ' → ' + JSON.stringify(y))
    }
    const text = (node: Element) =>
      JSON.stringify(
        [...node.childNodes]
          .filter((n) => n.nodeType !== 1 && (n.nodeType !== 3 || n.textContent?.trim()))
          .map((n) => [n.nodeName, n.nodeValue]),
      )
    if (text(a) !== text(b))
      lines.push(path + ' · ' + t('review.content') + '   ' + text(a) + ' → ' + text(b))
    const old = children(a),
      now = children(b)
    if (
      JSON.stringify([...old.keys()].filter((k) => now.has(k))) !==
      JSON.stringify([...now.keys()].filter((k) => old.has(k)))
    )
      lines.push(path + ' · ' + t('review.order'))
    for (const key of new Set([...old.keys(), ...now.keys()])) {
      const left = old.get(key),
        right = now.get(key)
      const here = path + '/' + key.replace(/#1$/, '')
      if (left && right) compare(left, right, here)
      else lines.push((left ? '− ' : '+ ') + here)
    }
  }
  compare(before.documentElement, after.documentElement, 'plan')
  const exterior = (d: XMLDocument) =>
    JSON.stringify(
      [...d.childNodes]
        .filter((n) => n !== d.documentElement)
        .map((n) => [n.nodeName, n.nodeValue]),
    )
  if (exterior(before) !== exterior(after)) lines.push(t('review.content') + ' · /')
  return lines
}
export function reviewXML(source: XMLDocument, baseline: string | null, issues: string[]) {
  const xml = serializeChecked(source)
  const lines = baseline === null ? [] : xmlChanges(parse(baseline), parse(xml))
  const summary =
    baseline === null
      ? t('ui.xml.verified.no.baseline')
      : lines.length
        ? t('review.caption') + ' · ' + lines.length
        : t('review.none')
  return { summary, lines: [...lines, t('review.notes') + ' · ' + issues.length, ...issues] }
}
