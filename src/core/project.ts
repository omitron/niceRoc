import { checkNaming, type Naming } from './naming'
import { validRange, type AddressRange } from './addresses'
import { storedZip } from '../rocrail/archive'
import { t } from '../i18n'

export type Module = {
  range?: AddressRange
  name: string
  profile?: string
  kind: 'input' | 'output'
  channels: number
}
export type Assignment = {
  module: string
  channel: number
  tag: 'fb' | 'sw' | 'sg' | 'co'
  id: string
}
export type Inventory = {
  naming?: Naming
  profiles?: Module[]
  dimensions?: { id: string; clearance: number; braking: number }[]
  sections?: { id: string; length: number }[]
  modules: Module[]
  assignments: Assignment[]
}
export const emptyInventory = (): Inventory => ({ modules: [], assignments: [] })

function invalid(): never {
  throw Error(t('projectBad'))
}
export function inventory(value: unknown): Inventory {
  const data = value as Inventory
  if (!data || !Array.isArray(data.modules) || !Array.isArray(data.assignments)) invalid()
  if (data.naming !== undefined) checkNaming(data.naming)
  if (data.profiles !== undefined) {
    if (!Array.isArray(data.profiles)) invalid()
    inventory({ modules: data.profiles, assignments: [] })
  }
  if (data.dimensions !== undefined) {
    if (
      !Array.isArray(data.dimensions) ||
      data.dimensions.some(
        (d) =>
          !d ||
          typeof d.id !== 'string' ||
          !d.id ||
          [d.clearance, d.braking].some((v) => !Number.isSafeInteger(v) || v < 0 || v > 2147483647),
      ) ||
      new Set(data.dimensions.map((d) => d.id)).size !== data.dimensions.length
    )
      invalid()
  }
  if (data.sections !== undefined) {
    if (
      !Array.isArray(data.sections) ||
      data.sections.some(
        (s) =>
          !s || typeof s.id !== 'string' || !s.id || !Number.isSafeInteger(s.length) || s.length < 1,
      ) ||
      new Set(data.sections.map((s) => s.id)).size !== data.sections.length
    )
      invalid()
  }
  const names = new Set<string>()
  for (const m of data.modules) {
    if (
      !m ||
      typeof m.name !== 'string' ||
      !m.name.trim() ||
      (m.range !== undefined && !validRange(m.range, m)) ||
      (m.profile !== undefined && typeof m.profile !== 'string') ||
      m.name.length > 80 ||
      names.has(m.name) ||
      !['input', 'output'].includes(m.kind) ||
      !Number.isInteger(m.channels) ||
      m.channels < 1 ||
      m.channels > 4096
    )
      invalid()
    names.add(m.name)
  }
  const occupied = new Set<string>(),
    assigned = new Set<string>()
  const modules = new Map(data.modules.map((m) => [m.name, m]))
  for (const a of data.assignments) {
    const m = modules.get(a?.module)
    if (
      !m ||
      !Number.isInteger(a.channel) ||
      a.channel < 1 ||
      a.channel > m.channels ||
      typeof a.id !== 'string' ||
      !a.id ||
      !(m.kind === 'input' ? a.tag === 'fb' : ['sg', 'sw', 'co'].includes(a.tag))
    )
      invalid()
    const slot = a.module + ':' + a.channel,
      target = a.tag + ':' + a.id
    if (occupied.has(slot) || assigned.has(target)) invalid()
    occupied.add(slot)
    assigned.add(target)
  }
  return data
}

function pack(xml: string, metadata: string) {
  return storedZip([
    { filename: 'plan.xml', data: xml },
    { filename: 'project.json', data: metadata },
  ])
}
export function projectFile(xml: string, hardware: Inventory, level: number) {
  return pack(xml, JSON.stringify({ version: 1, level, hardware: inventory(hardware) }))
}

// v1 uses a canonical two-entry stored ZIP. Validate the entire directory,
// lengths, names and CRCs by rebuilding it before accepting either payload.
export async function readProject(buffer: ArrayBuffer) {
  try {
    const view = new DataView(buffer),
      bytes = new Uint8Array(buffer)
    const decode = new TextDecoder('utf-8', { fatal: true })
    let offset = 0
    function entry(name: string) {
      const start = offset + 30 + name.length
      offset = start + view.getUint32(offset + 18, true)
      if (offset > bytes.length) invalid()
      return decode.decode(bytes.subarray(start, offset))
    }
    const xml = entry('plan.xml'),
      meta = entry('project.json')
    const expected = new Uint8Array(await pack(xml, meta).arrayBuffer())
    if (bytes.length !== expected.length || bytes.some((v, i) => v !== expected[i])) invalid()
    const { version, level, hardware } = JSON.parse(meta)
    if (version !== 1 || !Number.isFinite(level)) invalid()
    return { xml, level, hardware: inventory(hardware) }
  } catch {
    return invalid()
  }
}
