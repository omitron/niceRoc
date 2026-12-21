import { t } from '../i18n'
import { describeNode, references } from './removal'
import { inventory, type Inventory } from './project'
import { reserveMetadata, tags, type Tag } from './naming'

// Compute all replacements from the original values, including cycles.
export function planRename(doc: XMLDocument, edits: Map<Element, string>, hardware: Inventory) {
  const names = new Map<string, string>()
  const targets = new Set<string>()
  const taken = reserveMetadata(new Set<string>(), hardware)
  for (const node of edits.keys()) taken.delete(node.id)
  for (const node of doc.querySelectorAll('plan > * > [id]')) if (!edits.has(node)) taken.add(node.id)
  for (const node of edits.keys()) if (taken.has(node.id)) throw Error(t('nameConflict') + ' ' + node.id)
  const objects = new Set<Element>()
  function record(node: Element, id: string) {
    if (!node.id || names.has(node.id) || targets.has(id) || taken.has(id))
      throw Error(t('nameConflict') + ' ' + id)
    names.set(node.id, id)
    targets.add(id)
    objects.add(node)
  }
  for (const [node, id] of edits) {
    if (
      !tags.includes(node.tagName as Tag) ||
      !node.matches('plan > ' + node.tagName + 'list > ' + node.tagName) ||
      node.ownerDocument !== doc ||
      !doc.contains(node) ||
      !/^[-_\p{L}\p{N}]+$/u.test(id)
    )
      throw Error(t('badID') + ' ' + node.id)
    record(node, id)
  }
  const types = new Map([...objects].map((node) => [node.id, node.tagName]))
  const blocks = new Set([...objects].filter((e) => e.tagName === 'bk').map((e) => e.id))
  const routes = new Map<Element, string>()
  for (const route of doc.querySelectorAll('plan > stlist > st[id]')) {
    const id = route.id.replace(/\[([^\]]+?)([+-]?)\]/g, (token, key, side) =>
      blocks.has(key) ? '[' + names.get(key) + side + ']' : token,
    )
    if (id !== route.id) {
      routes.set(route, id)
      taken.delete(route.id)
    }
  }
  for (const [route, id] of routes) record(route, id)
  const routeIDs = new Set([...routes.keys()].map((e) => e.id))
  const changes = new Map<Attr, string>()
  for (const node of objects) changes.set(node.getAttributeNode('id')!, names.get(node.id)!)
  const { links, assigned, dimensions, sections } = references(doc, [...objects], hardware, true)
  for (const { owner, key, id } of links) {
    const field = owner.getAttributeNode(key)!
    if (changes.has(field) || ['desc', 'title', 'text'].includes(key)) continue
    const value = field.value
    if (
      ((key === 'routeids' && owner.matches('tk,fb,sg,sw,bk')) ||
        (key === 'byroute' && owner.matches('bk > fbevent'))) &&
      routes.size
    ) {
      const parts = value.split(/([,;|\s]+)/)
      if (
        parts.every(
          (part) =>
            routeIDs.has(part) ||
            (!names.has(part) &&
              ![...part.matchAll(/\[([^\]]+?)[+-]?\]/g)].some((m) => blocks.has(m[1]))),
        )
      ) {
        changes.set(field, parts.map((part) => names.get(part) ?? part).join(''))
        continue
      }
    }
    const type = types.get(id)
    if (
      type === 'bk' &&
      ((owner.matches('bklist > bk') && key === 'slaveblocks') ||
        (owner.matches('plan > locationlist > location') && key === 'blocks') ||
        (owner.matches('plan > linklist > link') && key === 'dst') ||
        (owner.matches('plan > stlist > st') && key === 'bkc'))
    ) {
      changes.set(
        field,
        value
          .split(',')
          .map((part) =>
            blocks.has(part.trim()) ? part.replace(part.trim(), () => names.get(part.trim())!) : part,
          )
          .join(','),
      )
      continue
    }
    const known =
      (type === 'bk' && owner.matches('tt > track') && key === 'bkid') ||
      (type === 'fb' &&
        ((owner.matches('sb > section') && ['fbid', 'fbidocc'].includes(key)) ||
          (owner.matches('sblist > sb') && key === 'fbenterid') ||
          (owner.matches('tt > track') && key === 'posfb') ||
          (owner.matches('bklist > bk') && ['fbplusid', 'fbminid'].includes(key)))) ||
      (type === 'sg' && owner.matches('bklist > bk,sblist > sb') && key === 'statesignal') ||
      (type === 'bk' &&
        ((key === 'blockid' && owner.matches('tk,fb,sg,sw,bk,co')) ||
          (key === 'block' && owner.matches('plan > sclist > sc > scentry')) ||
          (key === 'src' && owner.matches('plan > linklist > link')) ||
          (owner.matches('stlist > st') && ['bka', 'bkb'].includes(key)) ||
          (owner.matches('bk > fbevent') && key === 'from'))) ||
      (type === 'sg' &&
        owner.matches('bklist > bk') &&
        ['signal', 'wsignal', 'signalR', 'wsignalR'].includes(key)) ||
      (type === 'fb' &&
        ((owner.matches('bk > fbevent') && key === 'id') ||
          (owner.matches('sw,sg,tk,bk') && key === 'fbid'))) ||
      (type === 'sw' && owner.matches('st > swcmd') && key === 'id')
    if (value === id && known) {
      changes.set(field, names.get(id)!)
      continue
    }
    throw Error(t('unknownLink') + ' ' + describeNode(owner) + ' · ' + key + ' → ' + id)
  }
  const rename = <T extends { id: string }>(values: T[], matches: T[]) =>
    values.map((v) => (matches.includes(v) ? { ...v, id: names.get(v.id)! } : v))
  const next = inventory({
    ...hardware,
    assignments: rename(hardware.assignments, assigned),
    ...(hardware.sections ? { sections: rename(hardware.sections, sections) } : {}),
    ...(hardware.dimensions ? { dimensions: rename(hardware.dimensions, dimensions) } : {}),
  })
  return () => {
    for (const [field, value] of changes) field.value = value
    return next
  }
}
