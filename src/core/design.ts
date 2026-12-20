import { t } from '../i18n'
import type { Assignment, Inventory } from './project'

export type Design = { lengths?: number[]; clearance?: number; braking?: number }
export type Pin = { module: string; channel?: number }
export function checkDesign(design: Design, total: number, count: number) {
  const { lengths, clearance = 0, braking = 0 } = design
  if (
    lengths !== undefined &&
    (!Array.isArray(lengths) ||
      lengths.length !== count ||
      !count ||
      lengths.some((n) => !Number.isInteger(n) || n < 1) ||
      lengths.reduce((sum, n) => sum + n, 0) !== total)
  )
    throw Error(t('segmentSum'))
  if (!Number.isInteger(clearance) || clearance < 0 || (clearance > 0 && clearance >= total))
    throw Error(t('invalidClearance'))
  if (!Number.isInteger(braking) || braking < 0 || braking > total) throw Error(t('invalidBrake'))
}
export function distribute(total: number, count: number) {
  if (!count || total < count || !Number.isInteger(total)) return []
  return Array.from(
    { length: count },
    (_, i) => Math.floor((total * (i + 1)) / count) - Math.floor((total * i) / count),
  )
}
export function moveBoundary(lengths: number[], index: number, at: number) {
  const next = [...lengths],
    before = lengths.slice(0, index).reduce((a, b) => a + b, 0)
  const pair = lengths[index] + lengths[index + 1]
  next[index] = Math.max(1, Math.min(pair - 1, Math.round(at) - before))
  next[index + 1] = pair - next[index]
  return next
}

export function assignInputs(hardware: Inventory, ids: string[], fallback: string, pins: Pin[] = []) {
  const planned: Assignment[] = []
  const taken = new Set(hardware.assignments.map((a) => a.module + ':' + a.channel))
  // Reserve fixed ports before selecting any automatic ones.
  const rows = ids
    .map((id, i) => ({ id, ...(pins[i] ?? { module: fallback }) }))
    .filter((row) => row.module)
  for (const row of rows.sort(
    (a, b) => Number(b.channel !== undefined) - Number(a.channel !== undefined),
  )) {
    const m = hardware.modules.find((m) => m.kind === 'input' && m.name === row.module)
    if (!m) throw Error(t('missingDevice'))
    let channel = row.channel ?? 1
    if (row.channel === undefined) while (taken.has(m.name + ':' + channel)) channel++
    if (!Number.isInteger(channel) || channel < 1 || channel > m.channels)
      throw Error(t('pinRange', { name: m.name, max: m.channels }))
    const key = m.name + ':' + channel
    if (taken.has(key)) throw Error(t('duplicate'))
    taken.add(key)
    planned.push({ tag: 'fb', id: row.id, module: m.name, channel })
  }
  return planned.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
}
