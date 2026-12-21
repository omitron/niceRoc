import { attr } from './geometry'
import { routeIndex, routeNode } from './routes'
import { list, freshNode, setValue } from './workspace'
import { t } from '../i18n'

export const commandKeys = ['id', 'cmd', 'lock', 'check', 'protect', 'reduceV', 'atfree', 'mode']
export const commands = (st: Element) =>
  Array.from(st.children).filter((e) => e.tagName === 'swcmd')
export function addCommands(st: Element, ...rows: Element[]) {
  const last = commands(st).at(-1)
  if (last) last.after(...rows)
  else {
    const boundary = Array.from(st.children).find((e) =>
      ['incl', 'excl', 'actionctrl'].includes(e.tagName),
    )
    if (boundary) boundary.before(...rows)
    else st.append(...rows)
  }
}
export function unique(nodes: Element[]) {
  const map = new Map<string, Element | undefined>()
  for (const e of nodes) if (e.id) map.set(e.id, map.has(e.id) ? undefined : e)
  return map
}
export function suggestions(doc: XMLDocument, nodes: Element[], targets: Element[]) {
  const blocks = unique([...list(doc, 'bk'), ...list(doc, 'sb')]),
    find = routeIndex(nodes)
  const result = new Map<Element, Element[]>()
  for (const st of targets) {
    if (commands(st).length) continue
    const a = blocks.get(attr(st, 'bka') || ''),
      b = blocks.get(attr(st, 'bkb') || '')
    if (!a || !b || a === b || !nodes.includes(a) || !nodes.includes(b)) continue
    const search = find(a, b)
    const paths = search.routes.filter(
      (r) =>
        r.start === (attr(st, 'bkaside') === 'true') && r.end === (attr(st, 'bkbside') === 'true'),
    )
    if (!search.truncated && paths.length === 1 && paths[0].commands.length)
      result.set(st, commands(routeNode(doc, paths[0])))
  }
  return result
}
export function validateCommands(
  doc: XMLDocument,
  changes: Map<Element, Element>,
  confirmed: boolean,
) {
  const switches = unique(list(doc, 'sw')),
    routes = unique(list(doc, 'st'))
  for (const [st, draft] of changes) {
    const ids = new Set<string>()
    if (routes.get(st.id) !== st) throw Error(t('matrix.invalid') + ' ' + st.id)
    for (const row of commands(draft)) {
      if ((attr(row, 'type') || 'sw') !== 'sw') continue
      const sw = switches.get(row.id),
        type = sw && attr(sw, 'type')
      const allowed =
        type === 'threeway'
          ? ['straight', 'left', 'right']
          : type === 'dcrossing'
            ? ['straight', 'turnout', 'left', 'right']
            : type === 'left' || type === 'right'
              ? ['straight', 'turnout']
              : []
      const ctx = ' · ' + st.id + ' → ' + (row.id || '?')
      if (
        !allowed.includes(attr(row, 'cmd') || '') ||
        commandKeys
          .slice(2, 7)
          .some((k) => row.hasAttribute(k) && !['true', 'false'].includes(attr(row, k)!)) ||
        (row.hasAttribute('mode') && !/^\d+$/.test(attr(row, 'mode')!))
      )
        throw Error(t('matrix.invalid') + ctx)
      if (ids.has(row.id) && !confirmed) throw Error(t('matrix.repeat') + ctx)
      ids.add(row.id)
    }
  }
}
// TSV is always staged in separate clones. Never replace an existing sequence.
export function parseCommands(doc: XMLDocument, targets: Element[], text: string) {
  const routes = unique(targets),
    changes = new Map<Element, Element>()
  for (const [index, line] of text.replace(/\r\n?/g, '\n').split('\n').entries()) {
    if (!line) continue
    const [id, ...values] = line.split('\t'),
      st = routes.get(id)
    if (!st || commands(st).length || ![2, commandKeys.length].includes(values.length))
      throw Error(t('matrix.line') + ' ' + (index + 1) + ' · ' + id)
    const draft = changes.get(st) ?? (st.cloneNode(true) as Element)
    const row = freshNode(doc, 'swcmd', 0)
    values.forEach((value, i) => setValue(row, commandKeys[i], value))
    addCommands(draft, row)
    changes.set(st, draft)
  }
  if (!changes.size) throw Error(t('matrix.line'))
  return changes
}
