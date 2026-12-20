import { angle, attr, rect } from './geometry'
import { turnoutLegs, ports, stepFrom, type Port } from './network'

type Command = { id: string; cmd: 'straight' | 'turnout' }
type Path = { path: Element[]; commands: Command[]; start: boolean; exit: Port }
function plus(block: Element, index: number) {
  return index === (angle(block) >= 2 ? 1 : 0)
}

// Search directed exits. A block always ends the search along that branch.
export function findRoute(nodes: Element[], from: Element, to: Element) {
  if (from === to) return
  const sockets = new Map<string, Element>(),
    crowded = new Set<Element>(),
    cells = new Map<string, Element>()
  for (const e of nodes) {
    const ends = ports(e)
    if (!ends.length) continue
    for (const p of ends) sockets.set(p.join(), e)
    const [x, y, w, h] = rect(e)
    for (let i = 0; i < w; i++)
      for (let j = 0; j < h; j++) {
        const key = [x + i, y + j].join(),
          other = cells.get(key)
        if (other) {
          crowded.add(other)
          crowded.add(e)
        }
        cells.set(key, e)
      }
  }
  if (crowded.has(from)) return
  const queue: Path[] = ports(from).map((exit, i) => ({
    exit,
    start: plus(from, i),
    commands: [],
    path: [from],
  }))
  const seen = new Set<string>()
  for (const { exit, start, commands, path } of queue) {
    if (seen.has(exit.join())) continue
    seen.add(exit.join())
    const key = [...stepFrom(exit), (exit[2] + 2) % 4].join(),
      node = sockets.get(key)
    if (!node || crowded.has(node) || path.includes(node)) continue
    const ends = ports(node),
      entry = ends.findIndex((p) => p.join() === key),
      type = attr(node, 'type'),
      r = angle(node)
    if (node === to) return { path: [...path, to], commands, start, end: plus(to, entry) }
    if (node.tagName === 'bk') continue
    for (const [i, out] of ends.entries()) {
      if (i === entry) continue
      let next = commands
      if (node.tagName === 'sw') {
        if (type === 'crossing') {
          if (i !== (entry ^ 1)) continue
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
      if (type === 'dir' && out[2] !== (4 - r) % 4) continue
      queue.push({ exit: out, start, commands: next, path: [...path, node] })
    }
  }
}

export function routeNode(doc: XMLDocument, route: NonNullable<ReturnType<typeof findRoute>>) {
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
