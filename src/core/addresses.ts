import { t } from '../i18n'
import type { Module, Assignment } from './project'

export interface AddressRange {
  first: number
  bus: number
  iid: string
  ports: number
}
export function validRange(r: AddressRange, m: Module) {
  return (
    r &&
    typeof r.iid === 'string' &&
    r.iid.length <= 80 &&
    r.iid.trim() === r.iid &&
    Number.isInteger(r.bus) &&
    r.bus >= 0 &&
    r.bus <= 2147483647 &&
    Number.isInteger(r.first) &&
    r.first > 0 &&
    r.first + m.channels - 1 <= 2147483647 &&
    Number.isInteger(r.ports) &&
    r.ports >= 0 &&
    r.ports <= (m.kind === 'input' ? 0 : 256)
  )
}
export function channelAddress(r: AddressRange, channel: number) {
  const addr = r.first + Math.floor((channel - 1) / (r.ports || 1))
  const port = r.ports ? 1 + ((channel - 1) % r.ports) : 0
  return { addr, port, text: port ? addr + ' / ' + port : String(addr) }
}

export function previewAddresses(
  doc: XMLDocument,
  modules: Module[],
  current: Module,
  r: AddressRange,
  used: Assignment[],
) {
  if (!validRange(r, current)) throw Error(t('rangeInvalid'))
  const input = current.kind === 'input'
  const occupied = new Map<string, string>()
  const slot = (addr: number, port: number) => addr + ':' + port
  const devices = new Map<string, Element[]>()
  for (const e of doc.querySelectorAll(
    input ? 'plan > fblist > fb' : 'plan > swlist > sw, plan > sglist > sg, plan > colist > co',
  )) {
    const key = e.tagName + ':' + e.id
    devices.set(key, [...(devices.get(key) ?? []), e])
    if ((e.getAttribute('iid') || '') !== r.iid || Number(e.getAttribute('bus')) !== r.bus) continue
    for (const n of input || e.tagName === 'co'
      ? ['']
      : e.tagName === 'sg'
        ? ['1', '2', '3', '4']
        : ['1', '2']) {
      const addr = Number(e.getAttribute('addr' + n)),
        port = input ? 0 : Number(e.getAttribute('port' + n))
      if (addr || port) occupied.set(slot(addr, port), e.id)
    }
  }
  const writes: { node: Element; attributes: Record<string, string> }[] = []
  let skipped = 0
  const lines = used.map((a) => {
    const target = devices.get(a.tag + ':' + a.id)
    const { addr, port, text } = channelAddress(r, a.channel)
    const line = a.channel + ' · ' + a.id + ' → ' + text
    if (target?.length !== 1) throw Error(t('missingDevice') + ' · ' + a.id)
    const node = target[0]
    const address = input || node.tagName === 'co' ? 'addr' : 'addr1'
    const portKey = node.tagName === 'co' ? 'port' : 'port1'
    // Preserve explicit addressing, including port-only mappings and non-default buses.
    if (
      Number(node.getAttribute(address)) !== 0 ||
      Number(node.getAttribute(portKey)) !== 0 ||
      (node.getAttribute('iid') && node.getAttribute('iid') !== r.iid) ||
      (node.hasAttribute('bus') && Number(node.getAttribute('bus')) !== r.bus)
    ) {
      skipped++
      return (
        a.channel +
        ' · ' +
        a.id +
        ' · ' +
        t('keepAddress') +
        ' · ' +
        (node.getAttribute(address) || '—') +
        (Number(node.getAttribute(portKey)) ? ' / ' + node.getAttribute(portKey) : '')
      )
    }
    const other = occupied.get(slot(addr, port))
    if (other !== undefined) throw Error(t('rangeConflict', { address: text, id: other }))
    const attributes: Record<string, string> = { [address]: String(addr) }
    if (port) attributes[portKey] = String(port)
    if (r.bus) attributes.bus = String(r.bus)
    if (r.iid) attributes.iid = r.iid
    writes.push({ node, attributes })
    return line
  })
  for (const m of modules) {
    if (
      !m.range ||
      m === current ||
      m.kind !== current.kind ||
      m.range.iid !== r.iid ||
      m.range.bus !== r.bus
    )
      continue
    const last = channelAddress(r, current.channels).addr
    if (r.first <= channelAddress(m.range, m.channels).addr && m.range.first <= last)
      throw Error(t('rangeOverlap', { name: m.name }))
  }
  return { writes, skipped, lines }
}
