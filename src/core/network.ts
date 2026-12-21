import { isRoundTable,tableEdges } from './turntable'
import { isLevelCrossing } from './objects'
import { angle, attr, rect, pieceFor, type TrackPiece } from './geometry'
export type Port = [number, number, number]
export type Network = ReturnType<typeof railNetwork>
// Port directions use the same west, north, east, south order as dirs.
export const vectors = [
  [-1, 0],
  [0, -1],
  [1, 0],
  [0, 1],
]

export function isConnector(e: Element) {
  return (
    e.tagName === 'tk' &&
    ['connector', 'concurveleft', 'concurveright'].includes(attr(e, 'type') || '')
  )
}

export function connectorPairs(nodes: Element[]) {
  const groups = new Map<number, Element[]>()
  for (const node of nodes.filter(isConnector)) {
    const n = Number(attr(node, 'tknr'))
    if (!groups.has(n)) groups.set(n, [])
    groups.get(n)!.push(node)
  }
  return groups
}

export function ports(e: Element): Port[] {
  const [x, y, w, h] = rect(e),
    k = e.tagName,
    t = attr(e, 'type') ?? '',
    r = angle(e)
  if(isRoundTable(e))return tableEdges(e).map(e=>e.port)
  if (k === 'co' || k === 'dec' || k === 'tx' || k === 'tt' || !editable(e)) return []
  if (k === 'tk' && (isConnector(e) || ['buffer', 'curve'].includes(t))) {
    return (t === 'curve' ? trackEnds(t, r) : [(4 - r) % 4]).map((d) => [x, y, d])
  }
  const ends: Port[] =
    r % 2
      ? [
          [x, y, 1],
          [x, y + h - 1, 3],
        ]
      : [
          [x, y, 0],
          [x + w - 1, y, 2],
        ]
  if (k === 'sw') {
    if (t === 'left' || t === 'right') ends.push([x, y, turnoutLegs(t, r).branch])
    else if (t === 'threeway') ends.push([x, y, (5 - r) % 4], [x, y, (7 - r) % 4])
    else if (['crossing', 'dcrossing'].includes(t)) {
      const down = attr(e, 'dir') === 'true'
      if (r % 2) ends.push([x, y + (down ? h - 1 : 0), 0], [x, y + (down ? 0 : h - 1), 2])
      else ends.push([x + (down ? 0 : w - 1), y, 1], [x + (down ? w - 1 : 0), y, 3])
    } else if (!isLevelCrossing(e)) return []
  } else if (k === 'tk' && t && !['straight', 'dir'].includes(t)) return []
  return ends
}
export function railNetwork(nodes: Element[]) {
  const sockets = new Set<string>(),
    cells = new Set<string>(),
    ends: Port[] = []
  for (const node of nodes) {
    const points = ports(node)
    for (const port of points) {
      sockets.add(port.join())
      cells.add(port.slice(0, 2).join())
      ends.push(port)
    }
    if(isRoundTable(node)){
      const [x,y,n]=rect(node)
      for(let i=0;i<n;i++)for(let j=0;j<n;j++)cells.add([x+i,y+j].join())
    }
    if (node.tagName === 'bk' || node.tagName === 'sb') {
      const [x, y, w, h] = rect(node)
      for (let i = 1; i < Math.max(w, h) - 1; i++)
        cells.add([x + (w > 1 ? i : 0), y + (h > 1 ? i : 0)].join())
    }
  }
  return { sockets, cells, ends }
}
export function railStatus([x, y, d]: Port, network: Network) {
  const [dx, dy] = vectors[d]
  if (network.sockets.has([x + dx, y + dy, (d + 2) % 4].join())) return 'joined'
  return network.cells.has([x + dx, y + dy].join()) ? 'blocked' : 'open'
}
export function incoming(x: number, y: number, net: Network) {
  const sides = []
  for (const [d, [dx, dy]] of vectors.entries()) {
    if (net.sockets.has([x + dx, y + dy, (d + 2) % 4].join())) sides.push(d)
  }
  return sides
}
export function stepFrom([x, y, d]: Port) {
  const [dx, dy] = vectors[d]
  return [x + dx, y + dy]
}
export function editable(e: Element) {
  return ['tk', 'sw', 'fb', 'bk', 'sg', 'tx', 'sb', 'tt', 'co', 'dec'].includes(e.tagName)
}

export function trackEnds(type: string, r: number) {
  return type === 'curve' ? [(4 - r) % 4, (7 - r) % 4] : [r, (r + 2) % 4]
}
// Keep the alternating curves when possible. A diagonal between two
// parallel tracks may need a straight at one end to reach both ports.
export function fitDiagonal(run: TrackPiece[], net: Network) {
  if (run.length < 2) return
  for (const first of [true, false]) {
    const i = first ? 0 : run.length - 1
    const [, x, y] = run[i]
    const [, a, b] = run[first ? 1 : i - 1]
    const inward = vectors.findIndex(([dx, dy]) => x + dx === a && y + dy === b)
    const sides = incoming(x, y, net)
    if (sides.length !== 1) continue
    const piece = pieceFor(inward, sides[0])
    if (piece) run[i] = [piece[0], x, y, piece[1]]
  }
}
export function diagonalScore(run: TrackPiece[], net: Network) {
  let score = 0
  for (const piece of new Set([run[0], run.at(-1)])) {
    if (!piece) continue
    const [type, x, y, r] = piece
    if (type === 'curve') score++
    for (const d of trackEnds(type, r)) if (railStatus([x, y, d], net) === 'joined') score += 3
  }
  return score
}

// Both legal paths share the points end. A matching set of three ports
// alone cannot tell whether a train can traverse a particular pair.
export type Hand = 'left' | 'right'
export function turnoutLegs(hand: Hand, r: number) {
  const common = ((hand === 'right' ? 4 : 6) - r) % 4
  return { common, straight: (common + 2) % 4, branch: (7 - r) % 4 }
}

export function turnoutPlacement(
  hand: Hand,
  x: number,
  y: number,
  net: Network,
  source?: Element,
  rotation = 0,
) {
  const neighbors = incoming(x, y, net)
  const old = source?.tagName === 'tk' ? ports(source).map((p) => p[2]) : []
  // Prefer the actual track, including its open end at the end of a run.
  const path = old.length === 2 ? old : neighbors.length === 2 ? neighbors : []
  const diagonal = path.length === 2 && path[0] % 2 !== path[1] % 2
  const alternate = rotation % 2 === 1
  const type: Hand = diagonal && alternate ? (hand === 'left' ? 'right' : 'left') : hand
  if (!path.length && !neighbors.length) return { type, r: rotation }
  const candidates: { r: number; score: number }[] = []
  for (const r of [0, 3, 2, 1]) {
    const { common, straight, branch } = turnoutLegs(type, r)
    const ends = [common, straight, branch]
    if (path.length && (!path.includes(common) || !path.every((d) => ends.includes(d)))) continue
    const score = ends.reduce(
      (n, d) => n + { joined: 4, blocked: -1, open: 0 }[railStatus([x, y, d], net)],
      0,
    )
    candidates.push({ r, score })
  }
  candidates.sort((a, b) => b.score - a.score)
  const best = candidates.filter((c) => c.score === candidates[0].score)
  return { type, r: best[((4 - rotation) % 4) % best.length].r }
}

// A diagonal crosses two alternating curve shapes. The other shape exposes
// the two branch directions that would overlap the rail in this cell.
export function adjacentTurnout(source: Element, hand: Hand, net: Network, nodes: Element[]) {
  const [x, y] = rect(source)
  let curve = angle(source)
  const kind = attr(source, 'type')
  if (source.tagName === 'sw' && (kind === 'left' || kind === 'right')) {
    const { common, branch, straight } = turnoutLegs(kind, curve)
    if (railStatus([x, y, straight], net) === 'joined') return null
    curve = pieceFor(common, branch)![1]
  } else if (source.tagName !== 'tk' || kind !== 'curve') return
  const opposite = (curve + 2) % 4
  const r = (opposite + (hand === 'left' ? 3 : 0)) % 4
  const { straight } = turnoutLegs(hand, r)
  // Prefer the cell where the split faces away from the original approach.
  const sides = trackEnds('curve', curve).sort((a, b) => Number(a === straight) - Number(b === straight))
  for (const d of sides) {
    const [a, b] = stepFrom([x, y, d])
    const target = nodes.find(
      (e) =>
        e.tagName === 'tk' &&
        attr(e, 'type') === 'curve' &&
        angle(e) === opposite &&
        Number(attr(e, 'x')) === a &&
        Number(attr(e, 'y')) === b,
    )
    if (!target || railStatus([a, b, straight], net) === 'blocked') continue
    return { target, curve, r, x: a, y: b }
  }
  return null
}
