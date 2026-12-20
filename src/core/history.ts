import type { Inventory } from './project'
export interface HistoryStep {
  start: number
  end: number
  text: string
  label: string
  level: number
  wasDirty: boolean
  reverseLevel?: number
  hardware?: Inventory
}
export function applyDelta(source: string, { start, end, text }: HistoryStep) {
  return source.slice(0, start) + text + source.slice(source.length - end)
}
// Store just the changed span. Each stack points from the current XML to its neighbour.
export function delta(
  source: string,
  target: string,
  label: string,
  level: number,
  wasDirty: boolean,
): HistoryStep {
  let start = 0,
    end = 0
  const limit = Math.min(source.length, target.length)
  while (start < limit && source[start] === target[start]) start++
  while (end < limit - start && source[source.length - 1 - end] === target[target.length - 1 - end])
    end++
  return { start, end, text: target.slice(start, target.length - end), label, level, wasDirty }
}
