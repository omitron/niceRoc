import { attr } from './geometry'
import { unique } from './automation'
import { configureNode } from './blockSettings'
import { list, freshNode, setValue } from './workspace'
import { t } from '../i18n'

export const eventKeys = ['id', 'action', 'from', 'byroute', 'use_timer2', 'endpuls']
export const actions = ['enter', 'in', 'pre2in', 'enter2in', '-']
export const directions = ['all', 'all-reverse']
export const events = (block: Element) =>
  Array.from(block.children).filter((e) => e.tagName === 'fbevent')
export function addEvents(block: Element, ...rows: Element[]) {
  const last = events(block).at(-1)
  if (last) last.after(...rows)
  else {
    const boundary = Array.from(block.children).find((e) =>
      ['incl', 'excl', 'actionctrl'].includes(e.tagName),
    )
    if (boundary) boundary.before(...rows)
    else block.append(...rows)
  }
}
export function eventSuggestions(doc: XMLDocument, targets: Element[]) {
  const sensors = unique(list(doc, 'fb')),
    result = new Map<Element, Element[]>()
  for (const block of targets) {
    if (events(block).length || attr(block, 'virtual') === 'true') continue
    const ids = ['fbplusid', 'fbminid'].map((k) => attr(block, k) || '')
    if (
      ids[0] === ids[1] ||
      ids.some((id) => {
        const sensor = sensors.get(id)
        return !sensor || (attr(sensor, 'blockid') && attr(sensor, 'blockid') !== block.id)
      })
    )
      continue
    const draft = doc.createElement('bk')
    configureNode(draft, 0, {}, 'both', ids)
    result.set(block, events(draft))
  }
  return result
}
export function parseEvents(doc: XMLDocument, targets: Element[], text: string) {
  const blocks = unique(targets),
    changes = new Map<Element, Element>()
  for (const [index, line] of text.replace(/\r\n?/g, '\n').split('\n').entries()) {
    if (!line) continue
    const [id, ...values] = line.split('\t'),
      block = blocks.get(id)
    if (!block || events(block).length || ![2, 4, 6].includes(values.length))
      throw Error(t('events.line') + ' ' + (index + 1) + ' · ' + id)
    const draft = changes.get(block) ?? (block.cloneNode(true) as Element)
    const row = freshNode(doc, 'fbevent', 0)
    values.forEach((value, i) => setValue(row, eventKeys[i], value))
    addEvents(draft, row)
    changes.set(block, draft)
  }
  if (!changes.size) throw Error(t('events.line'))
  return changes
}
export class EventIssue extends Error {
  constructor(
    message: string,
    readonly row: Element,
    readonly key: string,
  ) {
    super(message)
  }
}
export function validateEvents(doc: XMLDocument, changes: Map<Element, Element>) {
  const sensors = unique(list(doc, 'fb')),
    blocks = unique([...list(doc, 'bk'), ...list(doc, 'sb')]),
    routes = unique(list(doc, 'st'))
  for (const [block, draft] of changes) {
    if (blocks.get(block.id) !== block) throw Error(t('events.invalid') + ' · ' + block.id)
    const original = events(block),
      rows = events(draft)
    const signature = (row: Element) => JSON.stringify(eventKeys.map((k) => attr(row, k)))
    const seen = new Set(
      rows.filter((row, i) => row.isEqualNode(original[i] ?? null)).map(signature),
    )
    for (const [i, row] of rows.entries()) {
      if (row.isEqualNode(original[i] ?? null)) continue
      const context = ' · ' + block.id + ' #' + (i + 1) + ' → ' + (row.id || '?')
      const action = attr(row, 'action') || '',
        from = attr(row, 'from') || '',
        via = attr(row, 'byroute') || ''
      const invalidFlag = ['use_timer2', 'endpuls'].find(
        (k) => row.hasAttribute(k) && !['true', 'false'].includes(attr(row, k)!),
      )
      const invalidKey = !sensors.get(row.id)
        ? 'id'
        : !actions.includes(action) && action !== original[i]?.getAttribute('action')
          ? 'action'
          : invalidFlag
      if (invalidKey) throw new EventIssue(t('events.invalid') + context, row, invalidKey)
      const route = routes.get(via)
      if (
        (from && !directions.includes(from) && !blocks.get(from)) ||
        (via &&
          !directions.includes(via) &&
          (!route ||
            attr(route, 'bkb') !== block.id ||
            (from && !directions.includes(from) && attr(route, 'bka') !== from))) ||
        (directions.includes(from) && directions.includes(via) && from !== via)
      )
        throw new EventIssue(
          t('events.route') + context + ' · ' + from + ' / ' + via,
          row,
          from && !directions.includes(from) && !blocks.get(from) ? 'from' : 'byroute',
        )
      if (seen.has(signature(row))) throw new EventIssue(t('events.duplicate') + context, row, 'id')
      seen.add(signature(row))
    }
  }
}
