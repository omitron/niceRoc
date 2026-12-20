import { freeTrack, nextName, formatName, reserveMetadata } from './naming'
import { assignInputs, checkDesign, type Design, type Pin } from './design'
import { checkSettings, mappingModes, type BlockSettings, type Mapping } from './blockSettings'
import { t } from '../i18n'
import type { Inventory } from './project'

export interface BlockOptions extends Design {
  prefix: string
  length: number
  span: number
  detection: boolean[]
  settings?: BlockSettings
  mapping?: Mapping
  module: string
}
export type Part = { tag: 'tk' | 'bk' | 'fb'; id: string; offset: number }
export function availableInputs(hardware: Inventory, name: string) {
  const module = hardware.modules.find((m) => m.kind === 'input' && m.name === name)
  const used = new Set(hardware.assignments.filter((a) => a.module === name).map((a) => a.channel))
  return Array.from({ length: module?.channels ?? 0 }, (_, i) => i + 1).filter((n) => !used.has(n))
}

// Build a detached proposal. Internal references and channel reservations
// belong to this placement only and become live together on Apply.
export function planBlock(
  options: BlockOptions,
  ids: Set<string>,
  hardware: Inventory,
  pins?: Pin[],
  track = 0,
  section = '',
) {
  const { prefix, length, span, detection, module } = options
  if (
    !/^[\p{L}\p{N}_-]{1,48}$/u.test(prefix) ||
    !Number.isInteger(length) ||
    length < 0 ||
    length > 2147483647 ||
    !Number.isInteger(span) ||
    span < 7 ||
    span > 64 ||
    detection.slice(1, -1).some((v) => v !== detection[1]) ||
    detection.length < 3 ||
    detection.length > 12 ||
    detection.length + 4 > span
  )
    throw Error(t('templateInvalid'))
  checkSettings(options.settings === undefined ? {} : options.settings, length)
  if (options.mapping !== undefined && !mappingModes.includes(options.mapping))
    throw Error(t('templateInvalid'))
  if (options.mapping && options.mapping !== 'links' && (!detection[0] || !detection.at(-1)))
    throw Error(t('mappingEnds'))
  if (Number(options.settings?.minlen) > length - (options.clearance ?? 0) && length > 0)
    throw Error(t('minimumConflict'))
  const needed = detection.filter(Boolean).length
  checkDesign(options, length, needed)
  if (options.lengths && options.mapping && options.mapping !== 'links') {
    const available =
      length - Math.max(options.lengths.at(-1)!, options.mapping === 'both' ? options.lengths[0] : 0)
    if ((options.braking ?? 0) > available) throw Error(t('brakeTooLong'))
  }
  const middle = Math.floor((span - 5) / 2)
  const slots = Array.from({ length: span - 4 }, (_, i) => (i <= middle ? i : i + 4))
  const roles = new Map<number, string>()
  detection.forEach((on, i) => {
    if (!on) return
    const last = detection.length - 1
    const offset =
      i === 0 ? 0 : i === last ? span - 1 : slots[Math.floor((i * (slots.length - 1)) / last)]
    roles.set(offset, i === 0 ? 'entry' : i === last ? 'exit' : i === 1 ? 'main' : 'main' + i)
  })
  const rules = hardware.naming?.enabled ? { ...hardware.naming, area: prefix } : undefined
  const occupied = reserveMetadata(new Set(ids), hardware)
  let n = 0,
    id: string,
    parts: Part[]
  do {
    n++
    id = rules
      ? formatName(rules, 'bk', track || n, undefined, section)
      : prefix + '-' + String(n).padStart(2, '0')
    if (rules) {
      if (track && occupied.has(id)) throw Error(t('nameConflict') + ' ' + id)
      if (!track) id = formatName(rules, 'bk', freeTrack(rules, occupied, n))
    }
    const used = new Set(occupied)
    used.add(id)
    parts = []
    for (let offset = 0; offset < span; offset++) {
      if (offset === middle + 1) {
        parts.push({ tag: 'bk', id, offset })
        offset += 3
      } else {
        const role = roles.get(offset)
        parts.push({
          tag: role ? 'fb' : 'tk',
          id: rules ? nextName(rules, role ? 'fb' : 'tk', used, id) : id + '-' + (role ?? 't' + offset),
          offset,
        })
      }
    }
  } while (parts.some((p) => occupied.has(p.id)))
  const sensors = parts.filter((p) => p.tag === 'fb').map((p) => p.id)
  const assignments = assignInputs(hardware, sensors, module, pins)
  const sections = options.lengths?.map((length, i) => ({ id: sensors[i], length })) ?? []
  const dimensions =
    options.clearance || options.braking
      ? [{ id, clearance: options.clearance ?? 0, braking: options.braking ?? 0 }]
      : []
  return {
    sections,
    dimensions,
    parts,
    id,
    length,
    needed,
    span,
    assignments,
    settings: options.settings,
    mapping: options.mapping,
  }
}
