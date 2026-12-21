import { angle, attr, rect } from './geometry'
import type { Port } from './network'

type Point = [number, number]
export function isRoundTable(node: Element) {
  return node.tagName === 'tt' && attr(node, 'traverser') !== 'true'
}
// Coordinates are local half-cells. Only edge midpoints can mate with a rail.
function rotate([x, y]: Point, n: number, turns: number): Point {
  for (let i = 0; i < turns; i++) [x, y] = [y, 2 * n - x]
  return [x, y]
}
function side([x, y]: Point, n: number) {
  if (![x, y].every((v) => Number.isSafeInteger(v) && v >= 0 && v <= 2 * n)) return -1
  if (y % 2 === 1 && (x === 0 || x === 2 * n)) return x === 0 ? 0 : 2
  if (x % 2 === 1 && (y === 0 || y === 2 * n)) return y === 0 ? 1 : 3
  return -1
}
function radial(n: number, nr: number): Point {
  const a = (nr * Math.PI) / 24
  const x = Math.cos(a),
    y = -Math.sin(a)
  const scale = n / Math.max(Math.abs(x), Math.abs(y))
  const snap = (v: number) =>
    Math.min(2 * n - 1, Math.max(1, 2 * Math.floor((n + scale * v + 1e-8) / 2) + 1))
  return Math.abs(x) >= Math.abs(y) ? [x > 0 ? 2 * n : 0, snap(y)] : [snap(x), y > 0 ? 2 * n : 0]
}
export function localEdge(track: Element, n: number): Point | undefined {
  const nr = Number(attr(track, 'nr'))
  if (!track.hasAttribute('nr') || !Number.isInteger(nr) || nr < 0 || nr > 48) return
  const xy: Point = [Number(attr(track, 'gridconx') ?? -1), Number(attr(track, 'gridcony') ?? -1)]
  if (xy.every((v) => v === -1)) return radial(n, nr)
  if (side(xy, n) >= 0) return xy
}
export function tableEdges(node: Element) {
  const [x, y, n] = rect(node)
  const result: { nr: number; port: Port; edge: Point }[] = []
  for (const track of node.children) {
    if (track.tagName !== 'track' || attr(track, 'show') === 'false') continue
    const local = localEdge(track, n)
    if (!local) continue
    const edge = rotate(local, n, angle(node))
    const port: Port = [
      x + Math.min(n - 1, Math.floor(edge[0] / 2)),
      y + Math.min(n - 1, Math.floor(edge[1] / 2)),
      side(edge, n),
    ]
    result.push({ nr: Number(attr(track, 'nr')), port, edge })
  }
  return result
}
export function proposedEdges(node: Element, ends: Port[]) {
  const [x, y, n] = rect(node)
  const used = new Set(
    [...node.children].filter((e) => e.tagName === 'track').map((e) => Number(attr(e, 'nr')) % 48),
  )
  const taken = new Set(tableEdges(node).map((e) => e.edge.join()))
  const additions: { nr: number; local: Point; side: number }[] = []
  let found = 0,
    conflicts = 0
  for (const [a, b, d] of ends) {
    const edge: Point = [2 * (a - x) + 1 + [-1, 0, 1, 0][d], 2 * (b - y) + 1 + [0, -1, 0, 1][d]]
    const direction = side(edge, n)
    if (direction !== (d + 2) % 4) continue
    found++
    if (taken.has(edge.join())) continue
    const local = rotate(edge, n, 4 - angle(node))
    const nr = (Math.round((Math.atan2(n - local[1], local[0] - n) * 24) / Math.PI) + 48) % 48
    if (used.has(nr)) {
      conflicts++
      continue
    }
    used.add(nr)
    taken.add(edge.join())
    additions.push({ nr, local, side: direction })
  }
  return { additions, found, conflicts }
}
