import { equipmentSize } from './objects'
export type Point = [number, number]
export type Box = [number, number, number, number]
export type TrackPiece = ['straight' | 'curve', number, number, number]
export const dirs = ['west', 'north', 'east', 'south']
export const attr = (e: Element, key: string) => e.getAttribute(key)
export const xy = (e: Element): Point => [Number(attr(e, 'x')), Number(attr(e, 'y'))]
export function angle(e: Element) {
  return Math.max(0, dirs.indexOf(attr(e, 'ori') ?? ''))
}
export function size(e: Element, r = angle(e)): Point {
  const equipment = equipmentSize(e, r)
  if (equipment) return equipment
  if (e.tagName === 'tx') {
    const span = (k: string) => Math.max(1, parseInt(attr(e, k) ?? '', 10) || 1)
    return [span('cx'), span('cy')]
  }
  const crossing =
    e.tagName === 'sw' &&
    ['crossing', 'dcrossing'].includes(attr(e, 'type') ?? '') &&
    attr(e, 'rectcrossing') !== 'true'
  const n = crossing
    ? 2
    : ['bk', 'sb'].includes(e.tagName)
      ? attr(e, 'smallsymbol') === 'true'
        ? 2
        : 4
      : 1
  return r % 2 ? [1, n] : [n, 1]
}
export function rect(e: Element, dx = 0, dy = 0, r = angle(e)): Box {
  let [x, y] = xy(e)
  return [x + dx, y + dy, ...size(e, r)]
}
export function overlap([x, y, w, h]: Box, [a, b, c, d]: Box) {
  return x < a + c && a < x + w && y < b + d && b < y + h
}
// Both endpoints are straight. The corner connects the two inward-facing sides.
export function trackRun(
  x: number,
  y: number,
  dx: number,
  dy: number,
  verticalFirst: boolean,
  r: number,
): TrackPiece[] {
  if (!dx && !dy) return [['straight', x, y, r]]
  const steps = Math.abs(dx) + Math.abs(dy)
  if (steps > 1000) return []
  const sx = Math.sign(dx),
    sy = Math.sign(dy),
    run: TrackPiece[] = []
  const bend = verticalFirst ? Math.abs(dy) : Math.abs(dx)
  const right = verticalFirst ? sx > 0 : sx < 0,
    down = verticalFirst ? sy < 0 : sy > 0
  // RocView demo/plan.xml: west LD, north RD, east RU, south LU.
  const corner = down ? (right ? 1 : 0) : right ? 2 : 3
  for (let i = 0; i <= steps; i++) {
    const vertical = dx && dy ? (i < bend ? verticalFirst : !verticalFirst) : !!dy
    if (dx && dy && i === bend) run.push(['curve', x, y, corner])
    else run.push(['straight', x, y, Number(vertical)])
    if (vertical) y += sy
    else x += sx
  }
  return run
}
export function clockwise(r: number) {
  return (r + 3) % 4
}

// A 45° line crosses alternating horizontal and vertical cell edges.
// Use ordinary Rocrail curves, with any excess distance on the longer axis straight.
export function diagonalRun(
  x: number,
  y: number,
  dx: number,
  dy: number,
  verticalFirst: boolean,
): TrackPiece[] {
  const steps = Math.abs(dx) + Math.abs(dy)
  if (steps > 1000 || !steps) return []
  if (!dx || !dy) return trackRun(x, y, dx, dy, verticalFirst, 0)
  const horizontal = dx > 0 ? 2 : 0,
    vertical = dy > 0 ? 3 : 1
  const path: number[] = []
  let h = Math.abs(dx),
    v = Math.abs(dy)
  while (h || v) {
    if (v && (!h || (path.length % 2 === 0) === verticalFirst)) {
      path.push(vertical)
      v--
    } else {
      path.push(horizontal)
      h--
    }
  }
  const other = (dir: number) => (dir === horizontal ? vertical : horizontal)
  const run: TrackPiece[] = []
  for (let i = 0; i <= steps; i++) {
    const prev = path[i - 1] ?? other(path[0])
    const next = path[i] ?? (path[i - 1] === path[i - 2] ? path[i - 1] : other(path[i - 1]))
    const [type, r] = pieceFor((prev + 2) % 4, next)!
    run.push([type, x, y, r])
    if (next === horizontal) x += Math.sign(dx)
    else y += Math.sign(dy)
  }
  return run
}
// Directions here point OUT of a cell. Infer the piece from its two sides.
export function pieceFor(a: number, b: number): [TrackPiece[0], number] | null {
  if (a === b) return null
  if ((a + 2) % 4 === b) return ['straight', a % 2]
  const r = [0, 1, 2, 3].find((i) => [a, b].includes((4 - i) % 4) && [a, b].includes((7 - i) % 4))
  return r === undefined ? null : ['curve', r]
}
