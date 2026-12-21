import { attr, angle, rect } from './geometry'
import { freshNode, list, validation, limit } from './workspace'
import { previewPairs } from './quickSetup'
import { settings } from './blockSettings'
import { t } from '../i18n'

export function increment(value: string, n = 1) {
  const match = /^(.*?)(\d+)(\D*)$/.exec(value)
  if (!match) return value + '-' + String(n).padStart(2, '0')
  const next = Number(match[2]) + n
  if (!Number.isSafeInteger(next)) throw Error(t('series.invalid'))
  return match[1] + String(next).padStart(match[2].length, '0') + match[3]
}
export function series(
  source: Element,
  visible: Element[],
  first: string,
  count: number,
  step: number,
  address: string,
  iid: string,
  bus: number,
) {
  if (
    !first.trim() ||
    first.trim() !== first ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > 48 ||
    !Number.isSafeInteger(step) ||
    step < 1 ||
    !Number.isSafeInteger(bus) ||
    bus < 0
  )
    throw Error(t('series.invalid'))
  const doc = source.ownerDocument
  const ids = new Set([...doc.querySelectorAll('plan > * > [id]')].map((e) => e.id))
  const blocks: Element[] = []
  const [x, y] = rect(source)
  const vertical = angle(source) % 2
  for (let i = 0; i < count; i++) {
    const block = freshNode(doc, 'bk', Number(attr(source, 'z')))
    block.id = i ? increment(first, i) : first
    if (ids.has(block.id)) throw Error(t('fast.idTaken', { id: block.id }))
    ids.add(block.id)
    for (const key of ['ori', 'len', 'smallsymbol', ...Object.keys(settings)])
      if (source.hasAttribute(key)) block.setAttribute(key, attr(source, key)!)
    for (const [key, value] of [
      ['x', x + (vertical ? step * (i + 1) : 0)],
      ['y', y + (vertical ? 0 : step * (i + 1))],
    ] as const) {
      if (!Number.isSafeInteger(value) || value < 0 || value > 2147483647)
        throw Error(t('series.invalid'))
      block.setAttribute(key, String(value))
    }
    const problem = validation(block, undefined, [...visible, ...blocks])
    if (problem) throw Error(block.id + ' · ' + problem)
    blocks.push(block)
  }
  if (!address) return blocks
  const plan = previewPairs(doc, blocks, iid, bus, Number(address))
  return plan.flatMap((p) => [p.block, ...p.sensors])
}

export const columns: Record<string, string[]> = {
  bk: ['desc', 'len', 'minlen', 'maxkmh'],
  st: ['desc', 'speed', 'speedpercent', 'preferred'],
  fb: ['desc', 'iid', 'bus', 'addr'],
  sw: ['desc', 'iid', 'bus', 'addr1', 'port1', 'addr2', 'port2'],
  sg: ['desc', 'iid', 'bus', 'addr1', 'port1'],
  co: ['desc', 'iid', 'bus', 'addr', 'port'],
  tk: ['desc'],
  tx: ['text', 'desc'],
}
export function checkTable(doc: XMLDocument, drafts: Map<Element, Element>, visible: Element[]) {
  const occupied = new Map<string, { id: string; changed: boolean }>()
  for (const [source, draft] of drafts) {
    for (const key of columns[source.tagName]) {
      const v = attr(draft, key)
      if (v === null || v === attr(source, key)) continue
      const max = limit(key)
      if (
        (max !== undefined && (!/^\d+$/.test(v) || Number(v) > max)) ||
        (key === 'speed' && !['min', 'mid', 'cruise', 'max', 'percent'].includes(v)) ||
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)
      )
        throw Error(source.id + ' · ' + key + ' · ' + t('sheet.invalid'))
    }
    const issue = validation(draft, source, visible)
    if (issue) throw Error(source.id + ' · ' + issue)
  }
  for (const kind of ['fb', 'sw', 'co', 'sg'])
    for (const original of list(doc, kind)) {
      const node = drafts.get(original) ?? original
      for (const suffix of kind === 'sg'
        ? ['1', '2', '3', '4']
        : kind === 'sw'
          ? ['1', '2']
          : ['']) {
        const addr = Number(
            attr(node, 'addr' + suffix) ||
              (kind === 'sg' && suffix === '1' ? attr(node, 'addr') : 0),
          ),
          port = Number(attr(node, 'port' + suffix))
        if (!addr && !port) continue
        const key = JSON.stringify([
          kind === 'fb',
          attr(node, 'iid') || '',
          Number(attr(node, 'bus')),
          addr,
          port,
        ])
        const changed = ['iid', 'bus', 'addr' + suffix, 'port' + suffix].some(
          (k) => attr(original, k) !== attr(node, k),
        )
        const other = occupied.get(key)
        if (other && (changed || other.changed))
          throw Error(node.id + ' · ' + t('fast.taken', { addr, id: other.id }))
        occupied.set(key, { id: node.id, changed })
      }
    }
}
