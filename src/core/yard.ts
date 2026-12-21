import { nextName, reserveMetadata, freeTrack } from './naming'
import { planBlock } from './block'
import { validateRecipe, type YardSpec } from './library'
import type { Inventory, Assignment } from './project'
import { t } from '../i18n'

type Piece = {
  type:
    | 'left'
    | 'crossing'
    | 'dir'
    | 'right'
    | 'straight'
    | 'curve'
    | 'buffer'
    | 'fb'
    | 'bk'
    | 'turntable'
  id: string
  x: number
  y: number
  r: number
  block?: string
  length?: number
  tableSize?: number
}

export function planYard(
  spec: YardSpec,
  existing: Set<string>,
  hardware: Inventory,
  inputs = false,
  outputs = false,
) {
  const config = validateRecipe(spec)
  if (config.kind !== 'yard') throw Error(t('yardInvalid'))
  const { block, tracks, double, mode } = config
  const shed = mode === 'shed',
    loop = mode === 'loop',
    tableSize = tracks % 2 ? tracks : tracks + 1
  const through = mode !== 'stub',
    pair = mode === 'pair',
    distance = tracks + 2,
    count = pair ? 2 : 1
  const ids = reserveMetadata(new Set(existing), hardware)
  const rules = hardware.naming?.enabled ? { ...hardware.naming, area: block.prefix } : undefined
  let track = 0
  const pieces: Piece[] = []
  const sections: NonNullable<Inventory['sections']> = [],
    dimensions: NonNullable<Inventory['dimensions']> = []
  const width =
    (config.padding ?? 0) + block.span * (double.length ? 2 : 1) + (config.direction ? 1 : 0)
  let serial = 0
  function rail(type: Piece['type'], x: number, y: number, r = 0) {
    let id
    if (rules) id = nextName(rules, ['right', 'left', 'crossing'].includes(type) ? 'sw' : 'tk', ids)
    else
      do {
        id = block.prefix + '-' + (type === 'right' || type === 'left' ? 'SW' : 'T') + ++serial
      } while (ids.has(id))
    ids.add(id)
    pieces.push({ type, x, y, r, id })
  }
  if (shed) {
    let id = block.prefix + '-TT'
    while (ids.has(id)) id = block.prefix + '-TT' + ++serial
    ids.add(id)
    pieces.push({ id, type: 'turntable', tableSize, x: 1, y: 0, r: 0 })
    rail('straight', 0, Math.floor(tableSize / 2))
  }
  // Each turnout feeds a curve on the next row. Offset the two ladders by
  // one cell per track so their diagonal branches meet at the cell edges.
  for (let bank = 0; bank < count; bank++) {
    const start = pieces.length
    const west =
      config.direction && (bank === 0 ? config.direction === 'west' : config.direction === 'east')
    for (let row = 0; row < tracks; row++) {
      // Even-sized fans leave the centre line free opposite the approach.
      const offset = shed && tracks % 2 === 0 && row >= tracks / 2 ? 1 : 0
      const y = loop ? row * 2 : row + offset
      let x = shed ? tableSize + 1 : loop ? 1 : y + 1
      const end = x + width
      if (loop) {
        rail(row ? 'curve' : 'right', 0, y, row ? 2 : 0)
        if (!row) {
          rail('straight', 0, 1, 1)
          rail('straight', end, 1, 1)
        }
      } else if (!shed) {
        if (y > 0) rail('curve', y - 1, y, 2)
        rail(y < tracks - 1 ? 'right' : 'straight', y, y)
      }
      if (config.direction) rail('dir', x++, y, west ? 0 : 2)
      const repeats = double.includes(bank * tracks + row + 1) ? 2 : 1
      const split = repeats === 2 && rules?.bk.includes('{section}')
      if (rules) track = freeTrack(rules, ids, track + 1)
      for (let i = 0; i < repeats; i++) {
        if (rules && i && !split) track = freeTrack(rules, ids, track + 1)
        const proposal = planBlock(
          { ...block, module: '' },
          ids,
          hardware,
          undefined,
          track,
          split ? (i ? 'B' : 'A') : '',
        )
        sections.push(...proposal.sections)
        dimensions.push(...proposal.dimensions)
        for (const p of proposal.parts) {
          ids.add(p.id)
          pieces.push({
            type: p.tag === 'tk' ? 'straight' : p.tag,
            x: x + (west ? block.span - p.offset - (p.tag === 'bk' ? 4 : 1) : p.offset),
            y,
            r: west ? 2 : 0,
            id: p.id,
            ...(p.tag === 'bk' ? { length: block.length } : { block: proposal.id }),
          })
        }
        x += block.span
      }
      while (x < end) rail('straight', x++, y)
      if (loop) rail('curve', end, y, row ? 3 : 0)
      else if (shed) rail('buffer', end, y)
      else if (through) {
        rail(y ? 'right' : 'straight', end, y, 2)
        if (y < tracks - 1) rail('curve', end + 1, y)
      } else rail('buffer', end, y)
    }

    if (pair)
      for (let i = start; i < pieces.length; i++) {
        pieces[i].x += 3
        pieces[i].y += bank * distance
      }
  }
  // Two independent paths cross on one fixed, rectangular crossing.
  function scissors(x: number, y: number) {
    const mid = Math.floor(distance / 2)
    rail('right', x, y)
    rail('straight', x + 1, y)
    rail('left', x + 2, y)
    rail('left', x, y + distance, 2)
    rail('straight', x + 1, y + distance)
    rail('right', x + 2, y + distance, 2)
    for (let i = 1; i < mid; i++) rail('straight', x, y + i, 1)
    rail('curve', x, y + mid, 2)
    rail('crossing', x + 1, y + mid)
    rail('curve', x + 2, y + mid, 0)
    for (let i = mid + 1; i < distance; i++) rail('straight', x + 2, y + i, 1)
    rail('curve', x + 2, y + 1, 3)
    rail('curve', x + 1, y + 1, 1)
    for (let i = 2; i < distance - 1; i++) if (i !== mid) rail('straight', x + 1, y + i, 1)
    rail('curve', x + 1, y + distance - 1, 3)
    rail('curve', x, y + distance - 1, 1)
  }
  if (pair) {
    scissors(0, 0)
    scissors(width + tracks + 4, tracks - 1)
  }
  const assignments: Assignment[] = []
  function allocate(kind: 'input' | 'output', targets: Piece[]) {
    let index = 0
    for (const m of hardware.modules) {
      if (m.kind !== kind) continue
      const occupied = new Set(
        hardware.assignments.filter((a) => a.module === m.name).map((a) => a.channel),
      )
      for (let channel = 1; channel <= m.channels && index < targets.length; channel++) {
        if (occupied.has(channel)) continue
        assignments.push({
          module: m.name,
          channel,
          tag: kind === 'input' ? 'fb' : 'sw',
          id: targets[index++].id,
        })
      }
    }
    if (index < targets.length)
      throw Error(t('yardCapacity', { kind: t(kind), needed: targets.length, free: index }))
  }
  const sensors = pieces.filter((p) => p.type === 'fb'),
    switches = pieces.filter((p) => p.type === 'right' || p.type === 'left')
  if (inputs) allocate('input', sensors)
  if (outputs) allocate('output', switches)
  return {
    pieces,
    sections,
    dimensions,
    settings: block.settings,
    mapping: block.mapping,
    assignments,
    span: loop ? width + 2 : shed ? tableSize + width + 2 : width + tracks + 1 + (pair ? 6 : 0),
    height: loop ? 3 : shed ? tableSize : tracks + (pair ? distance : 0),
    sensors: sensors.length,
    switches: switches.length,
    blocks: tracks * count + double.length,
  }
}
