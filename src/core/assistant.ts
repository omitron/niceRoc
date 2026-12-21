import { angle, attr, rect } from './geometry'
import { ports, stepFrom, type Port } from './network'
import { configureNode } from './blockSettings'
import { list, appendObject } from './workspace'
import { routeIndex, routeNode } from './routes'
import { unique } from './automation'
import { pairCandidates } from './quickSetup'

export type Proposal = { label: string; apply: () => void }
export function layoutSuggestions(doc: XMLDocument, nodes: Element[]) {
  const blocks = nodes.filter((n) => ['bk', 'sb'].includes(n.tagName))
  const available = pairCandidates(doc)
  const used = new Set([...doc.querySelectorAll('fbevent')].map((e) => e.id))
  for (const b of list(doc, 'bk'))
    for (const key of ['fbplusid', 'fbminid']) used.add(attr(b, key) || '')
  const sensors = unique(list(doc, 'fb')),
    tracks = unique(list(doc, 'tk'))
  const cells = new Map<string, Element | null>(),
    overlaps = new Set<Element>()
  for (const e of nodes) {
    if (['tx', 'dec'].includes(e.tagName)) continue
    const [x, y, w, h] = rect(e)
    for (let i = 0; i < Math.min(128, w); i++)
      for (let j = 0; j < Math.min(128, h); j++) {
        const key = [Number(attr(e, 'z')), x + i, y + j].join()
        const other = cells.get(key)
        if (other !== undefined) {
          if (other) overlaps.add(other)
          overlaps.add(e)
          cells.set(key, null)
        } else cells.set(key, e)
      }
  }
  // Trace from both ends of every block, including ineligible ones, so a
  // sensor shared across a short gap is never claimed by either block.
  const claims = new Map<Element, number>()
  function trace(block: Element, exit: Port) {
    const path: Element[] = []
    while (true) {
      const next = cells.get([Number(attr(block, 'z')), ...stepFrom(exit)].join())
      if (
        !next ||
        overlaps.has(next) ||
        !['tk', 'fb'].includes(next.tagName) ||
        path.includes(next)
      )
        break
      const ends = ports(next)
      const entry = ends.findIndex((p) => p[2] === (exit[2] + 2) % 4)
      if (ends.length !== 2 || entry < 0) break
      path.push(next)
      if (next.tagName === 'fb') {
        claims.set(next, (claims.get(next) || 0) + 1)
        return { sensor: next, path }
      }
      exit = ends[1 - entry]
    }
  }
  const pairs = blocks.map((b) => ({ b, sides: ports(b).map((p) => trace(b, p)) }))
  const links: Proposal[] = [],
    routes: Proposal[] = [],
    review = new Set<string>()
  for (const { b, sides } of pairs) {
    if (!available.has(b) || overlaps.has(b) || attr(b, 'embeddedfb') === 'true') continue
    if (angle(b) >= 2) sides.reverse()
    const [a, c] = sides
    if (
      !a ||
      !c ||
      [a, c].some(
        ({ sensor, path }) =>
          claims.get(sensor) !== 1 ||
          used.has(sensor.id) ||
          sensors.get(sensor.id) !== sensor ||
          path.some((e) => attr(e, 'blockid') || (e.tagName === 'tk' && tracks.get(e.id) !== e)),
      )
    ) {
      review.add(b.id)
      continue
    }
    const ids = [a.sensor.id, c.sensor.id],
      path = [...a.path, ...c.path]
    links.push({
      label:
        b.id +
        ' · + ' +
        ids[0] +
        ' / − ' +
        ids[1] +
        ' · ' +
        path
          .filter((e) => e.tagName === 'tk')
          .map((e) => e.id)
          .join(', '),
      apply: () => {
        const length = attr(b, 'len')
        configureNode(b, Number(length), {}, 'both', ids)
        if (length === null) b.removeAttribute('len')
        else b.setAttribute('len', length)
        for (const e of path) e.setAttribute('blockid', b.id)
      },
    })
  }
  const known = unique([...list(doc, 'bk'), ...list(doc, 'sb')]),
    switches = unique(list(doc, 'sw'))
  const existing = list(doc, 'st'),
    find = routeIndex(nodes)
  const candidates: Element[] = []
  for (const from of blocks) {
    if (known.get(from.id) !== from || attr(from, 'virtual') === 'true') continue
    const result = find(from)
    if (result.truncated) {
      review.add(from.id)
      continue
    }
    for (const stop of result.stops)
      if (['output', 'bridge', 'slip', 'overlap'].includes(stop.reason)) review.add(stop.node.id)
    for (const route of result.routes) {
      const to = route.path.at(-1)!
      if (
        known.get(to.id) !== to ||
        attr(to, 'virtual') === 'true' ||
        route.path.some((n) => n.tagName === 'sw' && switches.get(n.id) !== n)
      )
        continue
      const st = routeNode(doc, route)
      if (
        existing.some(
          (e) =>
            e.id === st.id ||
            (attr(e, 'bka') === from.id &&
              attr(e, 'bkb') === to.id &&
              ['bkaside', 'bkbside'].every(
                (k) => (attr(e, k) === 'true') === (attr(st, k) === 'true'),
              )),
        )
      )
        continue
      candidates.push(st)
    }
  }
  for (const [id, st] of unique(candidates)) {
    if (!st) {
      review.add(id)
      continue
    }
    routes.push({
      label: [id, ...Array.from(st.children, (c) => c.id + ' ' + attr(c, 'cmd'))].join(' · '),
      apply: () => appendObject(st),
    })
  }
  return { links, routes, review }
}
