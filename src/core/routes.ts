import { isLevelCrossing } from './objects'
import { angle, attr, rect } from './geometry'
import { connectorPairs, isConnector, turnoutLegs, ports, stepFrom, type Port } from './network'

type Command = { id: string; cmd: 'straight' | 'turnout' | 'left' | 'right' }
type Path = { path: Element[]; commands: Command[]; start: boolean; exit: Port }
function plus(block: Element, index: number) {
  return index === (angle(block) >= 2 ? 1 : 0)
}

export type Route = Omit<Path, 'exit'> & { end: boolean }
const layer = (node: Element) => Number(attr(node, 'z') || 0)

// Shared spatial index. Never join coincident cells on different levels.
export function routeIndex(nodes: Element[], review = false) {
  // Review can trace a possible connection under an output button.
  // Never include these assumptions in a regular route search.
  function endsOf(e: Element): Port[] {
    if (review && e.tagName === 'co') {
      const [x, y] = rect(e)
      return [0, 1, 2, 3].map((d) => [x, y, d])
    }
    if (review && e.tagName === 'tt' && attr(e, 'traverser') === 'true') {
      // A traverser can reach either edge of any configured row. This is
      // schematic only and does not establish a fixed route or a command.
      const [x, y, w, h] = rect(e)
      const vertical = angle(e) % 2 === 1
      const result: Port[] = []
      for (const row of new Set(
        [...e.children]
          .filter(
            (c) => c.tagName === 'track' && c.hasAttribute('nr') && attr(c, 'show') !== 'false',
          )
          .map((c) => Number(attr(c, 'nr'))),
      )) {
        if (!Number.isInteger(row) || row < 0 || row >= (vertical ? w : h)) continue
        if (vertical) result.push([x + row, y, 1], [x + row, y + h - 1, 3])
        else result.push([x, y + row, 0], [x + w - 1, y + row, 2])
      }
      return result
    }
    return ports(e)
  }
  const footprints = new Map<string, Element>()
  for (const node of nodes) {
    const [x, y, w, h] = rect(node)
    if (node.tagName === 'tx') continue
    for (let i = 0; i < Math.min(128, w); i++)
      for (let j = 0; j < Math.min(128, h); j++)
        footprints.set([layer(node), x + i, y + j].join(), node)
  }
  const mates = new Map<Element, Element>()
  for (const [n, ends] of connectorPairs(nodes)) {
    if (!Number.isSafeInteger(n) || n < 20 || ends.length !== 2) continue
    mates.set(ends[0], ends[1])
    mates.set(ends[1], ends[0])
  }
  const sockets = new Map<string, Element>(),
    crowded = new Set<Element>(),
    cells = new Map<string, Element>()
  for (const e of nodes) {
    const ends = endsOf(e)
    if (!ends.length) continue
    for (const p of ends) sockets.set([layer(e), ...p].join(), e)
    const [x, y, w, h] = rect(e)
    for (let i = 0; i < w; i++)
      for (let j = 0; j < h; j++) {
        const key = [layer(e), x + i, y + j].join(),
          other = cells.get(key)
        if (other) {
          crowded.add(other)
          crowded.add(e)
        }
        cells.set(key, e)
      }
  }
  // An output has no rail geometry. Infer a bend only with exactly two
  // facing real neighbours. Runs of adjacent buttons remain straight-only.
  const bends = new Map<Element, number[]>()
  if (review)
    for (const e of nodes) {
      if (e.tagName !== 'co') continue
      const facing = endsOf(e).map((p) =>
        sockets.get([layer(e), ...stepFrom(p), (p[2] + 2) % 4].join()),
      )
      const neighbours = facing.filter(Boolean)
      if (
        neighbours.length === 2 &&
        neighbours.every((n) => n!.tagName !== 'co' && !crowded.has(n!))
      )
        bends.set(
          e,
          facing.flatMap((n, i) => (n ? [i] : [])),
        )
    }
  return (from: Element, to?: Element, limit = 64) => {
    const routes: Route[] = []
    const stops = new Map<string, { reason: string; node: Element; at: number[] }>()
    function stop(reason: string, node: Element, at: number[]) {
      const k = [reason, layer(node), ...at].join()
      if (stops.size < 40) stops.set(k, { reason, node, at })
    }
    if (crowded.has(from)) stop('overlap', from, rect(from).slice(0, 2))
    if (crowded.has(from)) return { routes, stops: [...stops.values()], truncated: false }
    const queue: Path[] = ports(from).map((exit, i) => ({
      exit,
      start: plus(from, i),
      commands: [],
      path: [from],
    }))
    let steps = 0
    while (queue.length) {
      // Discard visited paths instead of retaining each prefix of a long line.
      const { exit, start, commands, path } = queue.shift()!
      if (++steps > 12000 || routes.length >= limit)
        return { routes, stops: [...stops.values()], truncated: true }
      const z = layer(path[path.length - 1])
      const key = [...stepFrom(exit), (exit[2] + 2) % 4].join(),
        node = sockets.get(z + ',' + key)
      if (!node) {
        const at = stepFrom(exit),
          hit = footprints.get([z, ...at].join())
        stop(
          !hit
            ? 'gap'
            : hit.tagName === 'co'
              ? 'output'
              : hit.tagName === 'tt'
                ? 'bridge'
                : 'facing',
          hit ?? path.at(-1)!,
          at,
        )
        continue
      }
      if (crowded.has(node)) {
        stop('overlap', node, stepFrom(exit))
        continue
      }
      if (path.includes(node)) continue
      const ends = endsOf(node),
        entry = ends.findIndex((p) => p.join() === key),
        type = attr(node, 'type'),
        r = angle(node)
      if (node.tagName === 'tt' && !review) {
        stop('bridge', node, stepFrom(exit))
        continue
      } // A moving bridge is never a fixed through path.
      if (isConnector(node)) {
        const mate = mates.get(node)
        if (!mate || crowded.has(mate)) stop('connector', node, stepFrom(exit))
        if (mate && !crowded.has(mate) && !path.includes(mate))
          queue.push({ exit: ports(mate)[0], commands, start, path: [...path, node, mate] })
        continue
      }
      if ((!to || node === to) && (node.tagName === 'bk' || node.tagName === 'sb'))
        routes.push({ path: [...path, node], commands, start, end: plus(node, entry) })
      if (node.tagName === 'bk' || node.tagName === 'sb') {
        if (to && node !== to) stop('block', node, stepFrom(exit))
        continue
      }
      if (ends.length === 1) stop('end', node, stepFrom(exit))
      if (type === 'dcrossing' && !review) stop('slip', node, stepFrom(exit))
      for (const [i, out] of ends.entries()) {
        if (i === entry) continue
        if (node.tagName === 'co' && i !== (entry + 2) % 4 && !bends.get(node)?.includes(i))
          continue
        let next = commands
        if (node.tagName === 'sw') {
          if (type === 'crossing' || isLevelCrossing(node)) {
            if (i !== (entry ^ 1)) continue
          } else if (type === 'threeway') {
            const common = (6 - r) % 4
            if (ends[entry][2] !== common && out[2] !== common) continue
            const other = ends[entry][2] === common ? out[2] : ends[entry][2]
            next = [
              ...commands,
              {
                id: node.id,
                cmd: other === (5 - r) % 4 ? 'right' : other === (7 - r) % 4 ? 'left' : 'straight',
              },
            ]
          } else if (type === 'dcrossing' && review) {
            // Preview only. Two legs on the same end cannot be connected.
            const flipped = (attr(node, 'dir') === 'true') !== (r % 2 === 1)
            const pair = flipped ? [2, 3, 0, 1] : [3, 2, 1, 0]
            if (i === pair[entry]) continue
          } else if (type === 'right' || type === 'left') {
            const { common, branch } = turnoutLegs(type, r)
            if (ends[entry][2] !== common && out[2] !== common) continue
            next = [
              ...commands,
              {
                id: node.id,
                cmd: out[2] === branch || ends[entry][2] === branch ? 'turnout' : 'straight',
              },
            ]
          } else continue
        }
        if (type === 'dir' && out[2] !== (4 - r) % 4) {
          stop('direction', node, stepFrom(exit))
          continue
        }
        queue.push({ exit: out, start, commands: next, path: [...path, node] })
      }
    }
    return { routes, stops: [...stops.values()], truncated: false }
  }
}

export function findRoute(nodes: Element[], from: Element, to: Element) {
  return routeIndex(nodes)(from, to, 1).routes[0]
}

export function sameRoute(st: Element, r: Route) {
  const commands = [...st.children].filter((e) => e.tagName === 'swcmd')
  return (
    r.start === (attr(st, 'bkaside') === 'true') &&
    r.end === (attr(st, 'bkbside') === 'true') &&
    commands.length === r.commands.length &&
    r.commands.every((c) =>
      commands.some(
        (e) =>
          e.id === c.id &&
          attr(e, 'cmd') === c.cmd &&
          (!attr(e, 'type') || attr(e, 'type') === 'sw'),
      ),
    )
  )
}

export function routeNode(doc: XMLDocument, route: Route) {
  if (
    route.path.some(
      (e) =>
        e.tagName === 'co' ||
        e.tagName === 'tt' ||
        (e.tagName === 'sw' && attr(e, 'type') === 'dcrossing'),
    )
  )
    throw Error('Preview path')
  const st = doc.createElement('st'),
    a = route.path[0].id,
    b = route.path.at(-1)!.id
  st.id = '[' + a + (route.start ? '+' : '-') + ']-[' + b + (route.end ? '+' : '-') + ']'
  for (const [k, v] of Object.entries({
    bka: a,
    bkb: b,
    bkaside: route.start,
    bkbside: route.end,
    show: false,
    x: 0,
    y: 0,
  }))
    st.setAttribute(k, String(v))
  for (const command of route.commands) {
    const sw = doc.createElement('swcmd')
    for (const [k, v] of Object.entries({ ...command, type: 'sw' })) sw.setAttribute(k, v)
    st.append(sw)
  }
  return st
}
