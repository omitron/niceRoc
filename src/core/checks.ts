import { t } from '../i18n'
import { rect, overlap } from './geometry'
import type { Inventory } from './project'

export function projectChecks(
  doc: XMLDocument,
  hardware: Inventory,
  drawn: Set<Element>,
  issue: (node: Element, message: string, info?: boolean) => void,
) {
  const nodes = (tag: string) => Array.from(doc.querySelectorAll('plan > ' + tag + 'list > ' + tag))
  const sensors = nodes('fb'),
    blocks = nodes('bk')
  const lengths = new Map(hardware.sections?.map((s) => [s.id, s.length]))
  for (const block of blocks) {
    const events = [...block.querySelectorAll('fbevent')]
    const ids = new Set(
      sensors.filter((s) => block.id && s.getAttribute('blockid') === block.id).map((s) => s.id),
    )
    for (const event of events) if (event.id) ids.add(event.id)
    if (block.getAttribute('embeddedfb') !== 'true' && block.getAttribute('virtual') !== 'true') {
      if (!ids.size) issue(block, t('noSensor'), true)
      else if (!events.length) issue(block, t('noEvents'), true)
    }
    const length = Number(block.getAttribute('len'))
    const sum = [...ids].reduce((n, id) => n + (lengths.get(id) ?? 0), 0)
    const complete = [...ids].every((id) => lengths.has(id))
    if (!(length > 0)) issue(block, t('noLength'), true)
    else if (ids.size && (sum > length || (complete && sum !== length)))
      issue(block, t('lengthConflict', { sum, length }))
    else if (!complete) issue(block, t('lengthUnknown'), true)
  }
  for (const s of lengths.keys())
    if (!sensors.some((n) => n.id === s)) issue(doc.documentElement, t('ui.missing.sensor') + s)
  const devices = [...sensors, ...nodes('sw'), ...nodes('sg'), ...nodes('co')]
  const assigned = new Set(hardware.assignments.map((a) => a.tag + ':' + a.id))
  for (const a of hardware.assignments) {
    if (devices.filter((d) => d.id === a.id && d.tagName === a.tag).length !== 1)
      issue(
        doc.documentElement,
        a.module + ' · ' + a.channel + ' · ' + t('missingDevice') + ' · ' + a.id,
      )
  }
  for (const kind of ['input', 'output'] as const) {
    const modules = hardware.modules.filter((m) => m.kind === kind)
    if (!modules.length) continue
    let free =
      modules.reduce((n, m) => n + m.channels, 0) -
      hardware.assignments.filter((a) => modules.some((m) => m.name === a.module)).length
    for (const d of devices) {
      if (d.tagName === 'sw' && d.getAttribute('type') === 'crossing') continue
      if ((d.tagName === 'fb') !== (kind === 'input') || assigned.has(d.tagName + ':' + d.id)) continue
      if (free-- > 0) issue(d, t('noAssignment'), true)
      else issue(d, t('unassignedDevice', { kind: t(kind) }))
    }
  }
  const switches = nodes('sw'),
    routeBlocks = [...blocks, ...nodes('sb')]
  for (const route of nodes('st')) {
    for (const key of ['bka', 'bkb']) {
      const id = route.getAttribute(key)
      if (id && !routeBlocks.some((b) => b.id === id)) issue(route, t('missingRouteRef', { id }))
    }
    for (const cmd of route.querySelectorAll('swcmd')) {
      if (
        (!cmd.hasAttribute('type') || cmd.getAttribute('type') === 'sw') &&
        !switches.some((sw) => sw.id === cmd.id)
      )
        issue(route, t('missingRouteRef', { id: cmd.id }))
    }
  }
  const placed = [...drawn]
    .filter((e) => ['tk', 'bk', 'fb', 'sw', 'sg', 'co', 'dec'].includes(e.tagName))
    .map((e) => ({ e, box: rect(e), z: Number(e.getAttribute('z')) }))
    .sort((a, b) => a.box[0] - b.box[0])
  const clashes = new Set<Element>()
  placed.forEach(({ e, box, z }, i) => {
    for (let j = i + 1; j < placed.length && placed[j].box[0] < box[0] + box[2]; j++) {
      const other = placed[j]
      if (z === other.z && overlap(box, other.box)) {
        clashes.add(e)
        clashes.add(other.e)
      }
    }
  })
  for (const e of clashes) issue(e, t('overlap'))
}
