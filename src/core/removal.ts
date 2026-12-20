import { attr } from './geometry'
import { editable } from './network'
import type { Inventory } from './project'
import { t } from '../i18n'

const nonLinks = new Set([
  'x',
  'y',
  'z',
  'cx',
  'cy',
  'ori',
  'type',
  'state',
  'show',
  'addr',
  'addr1',
  'addr2',
  'port',
  'port1',
  'port2',
  'bus',
  'prev_id',
])

// Use the same ID matching as rename and replacement, but keep the owner
// and attribute so a refusal can explain what needs attention.
export function references(doc: XMLDocument, nodes: Element[], hardware: Inventory, internal = false) {
  const ids = new Set(nodes.map((e) => e.id).filter(Boolean))
  const keys = new Set(nodes.map((e) => e.tagName + ':' + e.id))
  const assigned = hardware.assignments.filter((a) => keys.has(a.tag + ':' + a.id))
  const dimensions = (hardware.dimensions ?? []).filter((d) => keys.has('bk:' + d.id))
  const sections = (hardware.sections ?? []).filter((s) => keys.has('fb:' + s.id))
  const links: { id: string; owner: Element; key: string }[] = []
  const ignored = new Set(nodes.flatMap((e) => [e, ...e.querySelectorAll('*')]))
  if (ids.size)
    for (const owner of doc.querySelectorAll('*')) {
      if (!internal && ignored.has(owner)) continue
      for (const a of owner.attributes) {
        if (nonLinks.has(a.name)) continue
        const matches = new Set([a.value, ...a.value.split(/[,;|\s]+/)])
        for (const match of a.value.matchAll(/\[([^\]]+?)[+-]?\]/g)) matches.add(match[1])
        for (const id of matches) if (ids.has(id)) links.push({ id, owner, key: a.name })
      }
    }
  return { assigned, dimensions, sections, links }
}

export function describeNode(e: Element): string {
  const root = e.parentElement?.tagName.endsWith('list') ? e : (e.parentElement?.closest('[id]') ?? e)
  const level =
    root.hasAttribute('z') || root.hasAttribute('x') ? ' · Z ' + (attr(root, 'z') || '0') : ''
  return root.tagName + ' ' + root.id + (root === e ? '' : ' / ' + e.tagName) + level
}

function layoutItem(e: Element) {
  return (
    editable(e) &&
    e.parentElement?.tagName === e.tagName + 'list' &&
    e.parentElement.parentElement === e.ownerDocument.documentElement
  )
}

function simpleRoute(e: Element) {
  return (
    e.matches('plan > stlist > st') &&
    e.id &&
    [...e.children].every(
      (c) =>
        c.tagName === 'swcmd' &&
        !c.childElementCount &&
        ['straight', 'turnout'].includes(attr(c, 'cmd') ?? '') &&
        (!attr(c, 'type') || attr(c, 'type') === 'sw'),
    )
  )
}

export function planRemoval(doc: XMLDocument, nodes: Element[], hardware: Inventory) {
  const blocked = new Set<string>(),
    cleanup = new Set<string>()
  const remove = new Set(nodes)
  const targets = new Set(nodes.map((e) => e.tagName + ':' + e.id))
  const isTarget = (tag: string, id: string | null) => !!id && targets.has(tag + ':' + id)
  for (const node of nodes) {
    if (!layoutItem(node) && !simpleRoute(node)) blocked.add(describeNode(node))
  }
  for (const route of doc.querySelectorAll('plan > stlist > st')) {
    if (remove.has(route) || !simpleRoute(route)) continue
    const reasons = [attr(route, 'bka'), attr(route, 'bkb')].filter((id) => isTarget('bk', id))
    for (const cmd of route.children) if (isTarget('sw', cmd.id)) reasons.push(cmd.id)
    if (reasons.length) {
      remove.add(route)
      cleanup.add(t('removeRoute') + ' ' + describeNode(route) + ' ← ' + reasons.join(', '))
    }
  }
  const { assigned, sections, dimensions, links } = references(doc, [...remove], hardware)
  for (const a of assigned)
    cleanup.add(t('releaseChannel') + ' ' + a.module + ' / ' + a.channel + ' · ' + a.id)
  for (const s of [...sections, ...dimensions]) cleanup.add(t('removeMeasures') + ' ' + s.id)
  const edits: (() => void)[] = []
  const routes = new Set([...remove].filter((e) => e.tagName === 'st').map((e) => e.id))
  const handled = new Set<Element>()
  for (const { id, owner, key } of links) {
    const detail = describeNode(owner) + ' · ' + key + ' → ' + id
    if (key === 'blockid' && layoutItem(owner) && isTarget('bk', id) && attr(owner, key) === id) {
      edits.push(() => owner.removeAttribute(key))
      cleanup.add(t('unlink') + ' ' + detail)
    } else if (key === 'routeids' && layoutItem(owner)) {
      const values = attr(owner, key)!
        .split(',')
        .map((s) => s.trim())
      const discarded = values.filter((v) => routes.has(v))
      const keep = values.filter((v) => !routes.has(v))
      const mentions = (v: string) =>
        v === id || v.includes('[' + id + '+]') || v.includes('[' + id + '-]')
      if (!discarded.some(mentions) || keep.some(mentions)) {
        blocked.add(detail)
        continue
      }
      if (handled.has(owner)) continue
      handled.add(owner)
      edits.push(() =>
        keep.length ? owner.setAttribute(key, keep.join(',')) : owner.removeAttribute(key),
      )
      cleanup.add(t('unlink') + ' ' + describeNode(owner) + ' · routeids → ' + discarded.join(', '))
    } else if (
      key === 'id' &&
      owner.matches('plan > bklist > bk > fbevent') &&
      owner.id === id &&
      isTarget('fb', id) &&
      !owner.childElementCount
    ) {
      edits.push(() => owner.remove())
      cleanup.add(t('removeEvent') + ' ' + detail)
    } else blocked.add(detail)
  }
  function apply() {
    if (blocked.size) throw Error(t('removeBlocked'))
    edits.forEach((fn) => fn())
    remove.forEach((e) => e.remove())
    if (!assigned.length && !sections.length && !dimensions.length) return hardware
    const next = { ...hardware, assignments: hardware.assignments.filter((a) => !assigned.includes(a)) }
    if (next.sections) next.sections = next.sections.filter((s) => !sections.includes(s))
    if (next.dimensions) next.dimensions = next.dimensions.filter((d) => !dimensions.includes(d))
    return next
  }
  return { blocked, cleanup, apply }
}
