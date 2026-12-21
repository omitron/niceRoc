import { defaults } from '../src/core/naming'
import { expect, test } from 'vitest'
import { encodeLibrary, mergeLibrary, saveRecipe, type YardSpec } from '../src/core/library'
import { planYard } from '../src/core/yard'
import { inventory, emptyInventory } from '../src/core/project'

const block = { prefix: 'SB', length: 300, span: 7, detection: [true, true, true] }
const yard: YardSpec = { kind: 'yard', block, mode: 'through', tracks: 6, double: [1, 4] }

test('revisions are independent and imported name collisions preserve local templates', () => {
  const first = saveRecipe([], 'A', { kind: 'block', block })
  const edited = saveRecipe(first, 'A', yard)
  expect(edited[0].revision).toBe(2)
  expect(first[0].recipe.kind).toBe('block')
  expect(mergeLibrary(first, encodeLibrary(first))).toEqual(first)
  const merged = mergeLibrary(first, encodeLibrary(edited))
  expect(merged.map((item) => item.name)).toEqual(['A', 'A (2)'])
  expect(merged[1].recipe).toEqual(yard)
})
test('library import rejects invalid definitions atomically', () => {
  const good = saveRecipe([], 'A', yard)
  const file = JSON.parse(encodeLibrary(good))
  for (const patch of [
    { tracks: 13 },
    { double: [0] },
    { double: [1, 1] },
    { kind: 'other' },
    { block: { ...block, detection: [1, 1, 1] } },
  ]) {
    file.templates[0].recipe = { ...yard, ...patch }
    expect(() => mergeLibrary([], JSON.stringify(file))).toThrow()
  }
  expect(() => mergeLibrary([], JSON.stringify({ ...file, templates: [], version: 2 }))).toThrow()
})
test('two six-track yards reserve 45 of 48 inputs and 20 outputs without duplicate IDs', () => {
  const modules = [
    ...Array.from({ length: 3 }, (_, i) => ({ name: 'D' + i, kind: 'input', channels: 16 })),
    ...Array.from({ length: 4 }, (_, i) => ({ name: 'S' + i, kind: 'output', channels: 8 })),
  ]
  const hw = inventory({ modules, assignments: [] })
  const first = planYard(yard, new Set(), hw, true, true)
  const ids = new Set(first.pieces.map((p) => p.id))
  const second = planYard(
    { ...yard, double: [6] },
    ids,
    { modules: hw.modules, assignments: first.assignments },
    true,
    true,
  )
  const all = inventory({ modules, assignments: [...first.assignments, ...second.assignments] })
  expect(all.assignments.filter((a) => a.tag === 'fb')).toHaveLength(45)
  expect(all.assignments.filter((a) => a.tag === 'sw')).toHaveLength(20)
  expect(new Set([...first.pieces, ...second.pieces].map((p) => p.id)).size).toBe(
    first.pieces.length + second.pieces.length,
  )
  expect(() => planYard(yard, ids, all, true)).toThrow()
  expect(hw.assignments).toHaveLength(0)
  expect(
    planYard({ ...yard, mode: 'stub' }, ids, emptyInventory()).pieces.filter(
      (p) => p.type === 'buffer',
    ),
  ).toHaveLength(6)
})

test('block preferences survive nested library exchange and reject unsafe or inconsistent values', () => {
  const settings = {
    wait: 'true',
    waitmode: 'random',
    minwaittime: '5',
    maxwaittime: '12',
    waitside: '3',
    waittimeMin: '17',
    speedpercent: '80',
  }
  const recipe = { ...yard, block: { ...block, settings, mapping: 'both' as const } }
  const list = saveRecipe([], 'Two-way', recipe)
  expect(mergeLibrary([], encodeLibrary(list))[0].recipe).toEqual(recipe)
  const planned = planYard(recipe, new Set(), emptyInventory())
  expect(planned.settings).toEqual(settings)
  expect(planned.mapping).toBe('both')
  for (const invalid of [
    { wait: 'on' },
    { minwaittime: '35' },
    { minlen: '301' },
    { speedpercent: '101' },
    { locid: 'Train' },
    { id: 'overwrite' },
    { type: 'unknown' },
    { waittime: '-1' },
  ]) {
    const file = JSON.parse(encodeLibrary(list))
    file.templates[0].recipe.block.settings = invalid
    expect(() => mergeLibrary([], JSON.stringify(file))).toThrow()
  }
  expect(() =>
    saveRecipe([], 'Broken', {
      ...yard,
      block: { ...block, detection: [true, true, false], mapping: 'both' },
    }),
  ).toThrow()
})

import { distribute, moveBoundary, assignInputs } from '../src/core/design'
import { channelAddress, validRange } from '../src/core/addresses'

test('section boundaries conserve total length and leave each detector positive', () => {
  expect(distribute(10, 3)).toEqual([3, 3, 4])
  expect(moveBoundary([30, 180, 30], 1, 240)).toEqual([30, 209, 1])
  expect(moveBoundary([30, 180, 30], 0, 0)).toEqual([1, 209, 30])
  const long = {
    ...block,
    detection: [true, true, true, true],
    span: 8,
    lengths: [40, 100, 120, 40],
    clearance: 20,
    braking: 130,
    mapping: 'both' as const,
  }
  const config = { ...yard, block: long }
  const recipe = mergeLibrary([], encodeLibrary(saveRecipe([], 'Long tracks', config)))[0].recipe
  expect(recipe).toEqual(config)
  const plan = planYard(config, new Set(), emptyInventory())
  expect(plan.sections).toHaveLength(32)
  expect(new Set(plan.sections.map((s) => s.id)).size).toBe(32)
  expect(plan.dimensions).toHaveLength(8)
  for (const change of [
    { lengths: [40, 80, 120, 40] },
    { clearance: 300 },
    { braking: 270 },
    { span: 7 },
    { lengths: [0, 100, 160, 40] },
  ]) {
    expect(() => saveRecipe([], 'invalid', { ...yard, block: { ...long, ...change } })).toThrow()
  }
})

test('fixed ports precede automatic reservations and metadata rejects invalid ranges', () => {
  const modules = [
    { name: 'a', kind: 'input' as const, channels: 4 },
    { name: 'b', kind: 'input' as const, channels: 1 },
  ]
  const data = inventory({ modules, assignments: [] })
  const pins = [{ module: 'a' }, { module: 'b', channel: 1 }, { module: 'a', channel: 1 }]
  expect(assignInputs(data, ['X', 'Y', 'Z'], '', pins).map((a) => a.channel)).toEqual([2, 1, 1])
  expect(() => assignInputs(data, ['X', 'Y'], '', [pins[1], pins[1]])).toThrow()
  expect(data.assignments).toHaveLength(0)
  const r = { first: 21, bus: 0, iid: '', ports: 4 }
  expect(channelAddress(r, 5)).toEqual({ addr: 22, port: 1, text: '22 / 1' })
  expect(validRange(r, modules[0])).toBe(false)
  expect(() => inventory({ ...data, modules: [{ ...modules[0], range: r }] })).toThrow()
  expect(() =>
    inventory({ ...data, dimensions: [{ id: 'X', braking: -1, clearance: 0 }] }),
  ).toThrow()
})

test('yard naming pairs sections and reserves all generated IDs', () => {
  const naming = { ...defaults, enabled: true }
  const hardware = inventory({ ...emptyInventory(), naming })
  const plan = planYard(yard, new Set(['SB-01-B', 'SB-W01']), hardware)
  const ids = plan.pieces.map((p) => p.id)
  expect(new Set(ids).size).toBe(ids.length)
  expect(ids).toContain('SB-02-A')
  expect(ids).toContain('SB-02-B-RM03')
  expect(ids).toContain('SB-03')
  expect(ids).toContain('SB-W02')
  expect(ids).not.toContain('SB-W01')
  expect(() => inventory({ ...hardware, naming: { ...naming, tk: '{area}' } })).toThrow()
})
test('roundhouse fans are symmetrical for all supported sizes', () => {
  for (let tracks = 2; tracks <= 12; tracks++) {
    const plan = planYard(
      { ...yard, mode: 'shed', tracks, double: [] },
      new Set(),
      emptyInventory(),
    )
    const rows = plan.pieces.filter((p) => p.type === 'bk').map((p) => p.y)
    expect(rows).toHaveLength(tracks)
    expect(rows).toEqual([...rows].reverse().map((y) => plan.height - 1 - y))
  }
})

test('custom geometry never imports hardware, actions or unsupported element types', () => {
  const part = { tag: 'tk', attrs: { id: 'A', x: '0', y: '0' } }
  const data = { kind: 'shape' as const, parts: [part] }
  const saved = saveRecipe([], 'Mine', data)
  expect(mergeLibrary([], encodeLibrary(saved))).toEqual(saved)
  for (const extra of [
    { tag: 'ac' },
    { attrs: { ...part.attrs, addr: '45' } },
    { attrs: { ...part.attrs, x: '-1' } },
  ])
    expect(() => saveRecipe([], 'Invalid', { ...data, parts: [{ ...part, ...extra }] })).toThrow()
})
