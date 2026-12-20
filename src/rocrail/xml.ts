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
export function serializeChecked(source: XMLDocument) {
  const data = new XMLSerializer().serializeToString(source)
  if (!equalXML(parse(data), source)) throw Error(t('invalidExport'))
  return data
}
