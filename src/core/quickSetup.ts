import { attr } from './geometry'
import { list, sensorPair } from './workspace'
import { t } from '../i18n'

// Only propose changes to independent blocks. A sensor can also be linked
// from its own definition without an event or embedded flag on the block.
export function pairCandidates(doc: XMLDocument, pending: Element[] = []) {
  const attached = new Set(list(doc, 'fb').map((e) => attr(e, 'blockid')))
  const blocks = [...list(doc, 'bk'), ...pending]
  const ids = new Set<string>()
  const duplicates = new Set(list(doc, 'sb').map((e) => e.id))
  for (const b of blocks) {
    if (ids.has(b.id)) duplicates.add(b.id)
    ids.add(b.id)
  }
  return new Set(
    blocks.filter(
      (b) =>
        b.id.trim() &&
        b.id.trim() === b.id &&
        !/[,;|\r\n]/.test(b.id) &&
        !duplicates.has(b.id) &&
        !attached.has(b.id) &&
        !attr(b, 'fbplusid') &&
        !attr(b, 'fbminid') &&
        !b.querySelector('fbevent') &&
        attr(b, 'virtual') !== 'true',
    ),
  )
}

export function previewPairs(
  doc: XMLDocument,
  selected: Element[],
  iid: string,
  bus: number,
  first: number,
) {
  if (!selected.length) throw Error(t('fast.choose'))
  if (!Number.isSafeInteger(first) || first < 1) throw Error(t('fast.start'))
  if (
    !Number.isSafeInteger(bus) ||
    bus < 0 ||
    bus > 2147483647 ||
    first + 2 * selected.length - 1 > 2147483647
  )
    throw Error(t('fast.limit'))
  const eligible = pairCandidates(
    doc,
    selected.filter((e) => !e.parentNode && e.ownerDocument === doc && e.tagName === 'bk'),
  )
  const occupied = new Map<number, string>()
  const ids = new Set([...doc.querySelectorAll('plan > * > [id]')].map((e) => e.id))
  for (const sensor of list(doc, 'fb')) {
    if ((attr(sensor, 'iid') || '') === iid && Number(attr(sensor, 'bus')) === bus)
      occupied.set(Number(attr(sensor, 'addr')), sensor.id)
  }
  for (const block of selected) ids.add(block.id)
  let addr = first
  return selected.map((source) => {
    if (!eligible.has(source)) throw Error(t('obj.sensorConflict'))
    const block = source.cloneNode(true) as Element
    const sensors = sensorPair(block, [source.id + '+', source.id + '-'])
    for (const sensor of sensors) {
      if (ids.has(sensor.id)) throw Error(t('fast.idTaken', { id: sensor.id }))
      if (occupied.has(addr)) throw Error(t('fast.taken', { addr, id: occupied.get(addr)! }))
      ids.add(sensor.id)
      sensor.setAttribute('addr', String(addr++))
      if (iid) sensor.setAttribute('iid', iid)
      if (bus) sensor.setAttribute('bus', String(bus))
    }
    return { source, block, sensors }
  })
}

export function routeId(node: Element) {
  const endpoint = (key: string) =>
    '[' + attr(node, key) + (attr(node, key + 'side') === 'true' ? '+' : '-') + ']'
  return endpoint('bka') + '-' + endpoint('bkb')
}

// Copy only a simple command sequence. Stateful child definitions, conditions,
// scripts and imported extensions must not be transplanted into another route.
export function reusableCommands(route: Element) {
  const commands = [...route.children].filter((e) => e.tagName === 'swcmd')
  return commands.length &&
    commands.every(
      (e) =>
        !e.childNodes.length &&
        (!attr(e, 'type') || attr(e, 'type') === 'sw') &&
        e.id &&
        ['straight', 'turnout', 'left', 'right'].includes(attr(e, 'cmd') || '') &&
        e
          .getAttributeNames()
          .every((k) =>
            ['type', 'id', 'cmd', 'lock', 'check', 'protect', 'atfree', 'mode', 'reduceV'].includes(
              k,
            ),
          ),
    )
    ? commands
    : []
}
