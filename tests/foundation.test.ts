import { expect, test } from 'vitest'
import { overlap, trackRun } from '../src/core/geometry'
import { railStatus, incoming } from '../src/core/network'
import { applyDelta, delta } from '../src/core/history'
import { translator } from '../src/i18n'
import de from '../locales/de.json'
import en from '../locales/en.json'

test('touching edges are free, overlapping block interiors are occupied', () => {
  expect(overlap([0, 0, 4, 1], [4, 0, 1, 1])).toBe(false)
  expect(overlap([0, 0, 4, 1], [3, 0, 1, 1])).toBe(true)
})

test('bends follow the initial axis and long runs are bounded', () => {
  expect(trackRun(1, 1, 2, -1, false, 0)[2]).toEqual(['curve', 3, 1, 3])
  expect(trackRun(1, 1, 2, -1, true, 0)[1]).toEqual(['curve', 1, 0, 1])
  expect(trackRun(1, 1, 1000, 0, false, 0)).toHaveLength(1001)
  expect(trackRun(1, 1, 1000, 1, false, 0)).toEqual([])
})

test('only opposing ports join, including next to a block interior', () => {
  const network = { sockets: new Set(['2,1,0']), cells: new Set(['2,1', '3,1']), ends: [] }
  expect(incoming(1, 1, network)).toEqual([2])
  expect(railStatus([1, 1, 2], network)).toBe('joined')
  expect(railStatus([3, 0, 3], network)).toBe('blocked')
  expect(railStatus([1, 1, 3], network)).toBe('open')
})

test('history restores exact spans in either direction', () => {
  for (const [from, to] of [
    ['', 'x'],
    ['abc', 'abc'],
    ['ä🚂z', 'ä🚃z'],
    ['<plan/>', '<plan><!--x--></plan>'],
  ]) {
    expect(applyDelta(from, delta(from, to, 'Edit', 12, true))).toBe(to)
    expect(applyDelta(to, delta(to, from, 'Edit', 12, false))).toBe(from)
  }
})

test('German and English messages have matching keys and parameters', () => {
  expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort())
  const params = (s: string) => (s.match(/{\w+}/g) ?? []).sort()
  for (const key of Object.keys(en) as Array<keyof typeof en>) {
    expect(params(de[key])).toEqual(params(en[key]))
  }
  expect(translator('de-AT')('selected', { count: 2 })).toBe('2 ausgewählt')
  expect(translator('en-GB')('open')).toBe('Open')
  expect(translator('fr')('items', { count: 0 })).toBe('0 elements')
})

import { emptyInventory, projectFile, readProject, inventory } from '../src/core/project'
import { storedZip } from '../src/rocrail/archive'

test('portable project round trips exact XML and rejects damaged archives and unsupported versions', async () => {
  const xml = '<plan><!--Höfe--><unknown/></plan>',
    hardware = emptyInventory()
  const bytes = await projectFile(xml, hardware, 12).arrayBuffer()
  expect(await readProject(bytes)).toEqual({ xml, hardware, level: 12 })
  new Uint8Array(bytes)[50] ^= 1
  await expect(readProject(bytes)).rejects.toThrow()
  await expect(readProject(bytes.slice(0, 12))).rejects.toThrow()
  const future = storedZip([
    { filename: 'plan.xml', data: xml },
    { filename: 'project.json', data: JSON.stringify({ version: 2, hardware, level: 12 }) },
  ])
  await expect(readProject(await future.arrayBuffer())).rejects.toThrow()
})

test('inventory rejects duplicate channels, repeated targets, wrong types and overflow', () => {
  const modules = [{ name: 'D', channels: 3, kind: 'input' }]
  const a = { module: 'D', tag: 'fb', id: 'A', channel: 1 }
  for (const b of [{ id: 'B' }, { channel: 2 }, { id: 'B', channel: 4 }, { tag: 'sw', channel: 2 }]) {
    expect(() => inventory({ modules, assignments: [a, { ...a, ...b }] })).toThrow()
  }
})

import { planBlock } from '../src/core/block'

test('block templates skip existing IDs, respect independent lengths and allocate free inputs only', () => {
  const hardware = inventory({
    modules: [{ name: 'D', channels: 3, kind: 'input' }],
    assignments: [{ module: 'D', channel: 2, tag: 'fb', id: 'other' }],
  })
  const options = { prefix: 'Yard', span: 12, length: 450, detection: [true, false, true], module: 'D' }
  const proposal = planBlock(options, new Set(['Yard-01-entry']), hardware)
  expect(proposal.id).toBe('Yard-02')
  expect(proposal.parts.map((p) => p.offset)).toEqual([0, 1, 2, 3, 4, 8, 9, 10, 11])
  expect(proposal.assignments.map((a) => a.channel)).toEqual([1, 3])
  expect(() => planBlock({ ...options, detection: [true, true, true] }, new Set(), hardware)).toThrow()
  expect(hardware.assignments).toHaveLength(1)
})
