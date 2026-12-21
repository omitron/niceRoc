import { layoutSuggestions, type Proposal } from '../core/assistant'
import { actions } from '../core/events'
import { matrixForm } from './automation'
import { columns } from '../core/series'
import { seriesForm, sheetForm } from './series'
import { el, button, describe, section } from './objectControls'
import { pairSetup, routeSetup, commandCopy } from './quickSetup'
import { t } from '../i18n'
import { attr } from '../core/geometry'
import { settings, type BlockKey } from '../core/blockSettings'
import { isConnector } from '../core/network'
import { routeIndex, routeNode, sameRoute } from '../core/routes'
import { parse } from '../rocrail/xml'
import {
  types,
  groups,
  fields,
  children,
  flags,
  limit,
  list,
  freshNode,
  appendObject,
  setValue,
  target,
  multiple,
  validation,
  availablePair,
  sensorPair,
  comparePlans,
} from '../core/workspace'

type Context = {
  doc: XMLDocument
  visible: () => Element[]
  level: number
  change: (fn: () => void, label: string) => void
  links: (source: Element) => string[]
  locate: (node: Element) => void
  backup: () => boolean
  selectRoute: (route: Element) => void
}
type Key = Parameters<typeof t>[0]
const msg = (key: string) => t(key as Key)
const nameOf = (tag: string) => msg('obj.' + tag)
function fieldName(key: string) {
  const base = key.replace(/^(addr|port|gate|inv)\d$/, '$1')
  const label = msg('of.' + base)
  return label === 'of.' + base
    ? Object.hasOwn(settings, key)
      ? msg('bk.' + key)
      : key
    : label + key.slice(base.length)
}
const words = (s: string) => s.split(' ').filter(Boolean)
const choices: Record<string, string> = {
  ori: 'west north east south',
  'sw.type': 'left right threeway crossing dcrossing accessory',
  'sg.type': 'light semaphore',
  'sg.signal': 'main blockstate',
  'tk.type': 'straight curve dir buffer connector concurveleft concurveright',
  'fbevent.action': actions.join(' '),
  'swcmd.cmd': 'straight turnout left right green red yellow white blank track on off',
  'swcmd.type': 'sw sg co',
  'st.speed': 'min mid cruise max percent',
}
export function workspace(ctx: Context, start?: Element, mode = '') {
  const { doc, visible } = ctx
  const modal = document.querySelector<HTMLDialogElement>('#objectDialog')!
  modal.replaceChildren()
  const bar = el('header', modal)
  el('strong', bar, t('objectsTitle'))
  let dirty = false
  const canLeave = () => !dirty || confirm(t('obj.discard'))
  const close = () => {
    if (canLeave()) modal.close()
  }
  modal.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  button(bar, t('obj.interfaces'), () => {
    if (canLeave()) interfaces()
  })
  const file = el('input', bar)
  file.type = 'file'
  file.accept = '.xml'
  file.hidden = true
  describe(file, t('obj.audit'))
  button(bar, t('obj.verify'), () => {
    if (canLeave()) {
      file.value = ''
      file.click()
    }
  }).title = t('obj.audit')
  button(bar, t('ui.close'), close)
  const body = el('div', modal)
  body.className = 'objectLayout'
  const side = el('div', body),
    main = el('div', body)
  side.className = 'objectSide'
  main.className = 'objectMain'
  const category = el('select', side)
  category.id = 'objectType'
  describe(category, t('objectsTitle'))
  if (start && !types.includes(start.tagName)) start = undefined
  let tag = start?.tagName || 'bk'
  const search = el('input', side)
  search.type = 'search'
  search.placeholder = t('fast.filter')
  describe(search, search.placeholder)
  const tools = el('div', side)
  const rows = el('div', side)
  rows.className = 'objectRows'
  const footer = el('footer', modal)
  const status = el('span', footer)
  status.setAttribute('role', 'status')
  const onward = button(footer, t('fast.next'), () => {})
  onward.title = t('fast.nextHelp')
  onward.id = 'applyNext'
  const apply = button(footer, t('action.apply'), () => {})
  apply.id = 'applyObject'
  apply.className = 'active'
  const error = (message: string) => {
    status.textContent = message
    status.className = 'error'
  }
  let mark: Element | undefined
  function reset() {
    dirty = false
    modal.classList.remove('sheetOpen', 'sheetFocus')
    search.disabled = false
    main.replaceChildren()
    main.scrollTop = 0
    status.textContent = ''
    status.className = ''
    apply.hidden = true
    apply.disabled = false
    onward.hidden = true
    onward.onclick = null
  }
  function filtered() {
    const q = search.value.toLowerCase().trim()
    return list(doc, tag).filter(
      (e) => !q || [...e.attributes].some((a) => a.value.toLowerCase().includes(q)),
    )
  }
  function renderList() {
    rows.replaceChildren()
    const found = filtered()
    const shown = new Set(visible())
    for (const node of found) {
      const label =
        node.id +
        ' · ' +
        (shown.has(node) ? 'Z' + (attr(node, 'z') || 0) : nameOf(tag)) +
        (attr(node, 'show') === 'false' ? ' · ' + t('obj.hide') : '')
      const b = button(rows, label, () => {
        if (canLeave()) edit(node)
      })
      b.title = attr(node, 'desc') || label
      b.setAttribute('aria-pressed', String(node === mark))
    }
    if (!found.length) el('p', rows, t('obj.empty'))
    sheet.hidden = !columns[tag] || !found.length
    batch.disabled = found.length === 0
    eventMatrix.hidden = pairs.hidden = tag !== 'bk' || !found.length
    matrix.hidden = audit.hidden = tag !== 'st' || !found.length
    updateNext()
  }
  function following() {
    const matches = filtered()
    const i = mark ? matches.indexOf(mark) : -1
    return i < 0 ? undefined : matches[i + 1]
  }
  function updateNext() {
    onward.hidden = !onward.onclick || !following()
  }
  function refresh() {
    category.replaceChildren()
    for (const [label, members] of [
      ['routePlan', 'bk fb sw sg tk co tx sb tt'],
      ['hardware', 'dec'],
      ['operations', 'st ac vr link location sc'],
    ]) {
      const group = el('optgroup', category)
      group.label = nameOf(label)
      for (const k of words(members))
        group.append(new Option(nameOf(k) + ' · ' + list(doc, k).length, k))
    }
    category.value = tag
    renderList()
  }
  const create = button(tools, '＋ ' + t('obj.new'), () => {
    if (canLeave()) edit(undefined, freshNode(doc, tag, ctx.level))
  })
  create.id = 'newObject'
  const batch = button(tools, t('obj.batch'), () => {
    if (canLeave()) bulk(filtered())
  })
  const pairs = button(tools, t('fast.pairs'), () => {
    if (!canLeave()) return
    const targets = filtered()
    reset()
    mark = undefined
    renderList()
    apply.hidden = false
    pairSetup(
      doc,
      main,
      targets,
      apply,
      status,
      () => (dirty = true),
      (plan) => {
        ctx.change(() => {
          for (const row of plan) {
            row.source.replaceWith(row.block)
            row.sensors.forEach(appendObject)
          }
        }, t('fast.pairTitle'))
        edit(plan[0].block)
        status.textContent = t('obj.saved') + ' · ' + plan.length
      },
    )
  })
  pairs.id = 'setupPairs'
  const form = () => ({
    host: main,
    apply,
    status,
    visible: visible(),
    changed: () => {
      dirty = true
    },
  })
  const sheet = button(tools, t('sheet'), () => {
    if (!canLeave()) return
    const targets = filtered()
    reset()
    mark = undefined
    renderList()
    modal.classList.add('sheetOpen')
    search.disabled = true
    apply.hidden = false
    button(main, t('sheet.focusBack'), () => modal.classList.remove('sheetFocus')).className =
      'sheetBack'
    sheetForm(
      form(),
      targets,
      fieldName,
      (node) => {
        modal.classList.add('sheetFocus')
        ctx.locate(node)
      },
      (drafts) => {
        const first = [...drafts.values()][0]
        if (!first) return
        ctx.change(() => {
          for (const [source, node] of drafts) source.replaceWith(node)
        }, t('sheet'))
        edit(first)
        status.textContent = t('obj.saved') + ' · ' + drafts.size
      },
    )
  })
  sheet.id = 'openSheet'
  const matrix = button(tools, t('matrix'), () => openMatrix(false))
  const eventMatrix = button(tools, t('events'), () => openMatrix(true))
  eventMatrix.id = 'eventMatrix'
  function openMatrix(isEvent: boolean) {
    if (!canLeave()) return
    reset()
    mark = undefined
    renderList()
    modal.classList.add('sheetOpen')
    search.disabled = true
    apply.hidden = false
    matrixForm(
      form(),
      doc,
      filtered(),
      fieldName,
      (changes) => {
        ctx.change(
          () => {
            for (const [source, node] of changes) source.replaceWith(node)
          },
          t(isEvent ? 'events' : 'matrix'),
        )
        refresh()
        first()
        status.textContent = t('obj.saved') + ' · ' + changes.size
      },
      isEvent,
    )
  }
  matrix.id = 'commandMatrix'
  const audit = button(tools, t('path.audit'), () => {
    if (!canLeave()) return
    reset()
    const nodes = visible(),
      find = routeIndex(nodes),
      review = routeIndex(nodes, true)
    const blocks = nodes.filter((n) => ['bk', 'sb'].includes(n.tagName))
    const stats = new Map<string, number>()
    el('h2', main, t('path.audit'))
    el('p', main, t('path.auditNote'))
    const summary = el('strong', main)
    for (const st of list(doc, 'st')) {
      const [a, b] = ['bka', 'bkb'].map((k) => blocks.filter((n) => n.id === attr(st, k)))
      let reason = 'ambiguous'
      if (a.length === 1 && b.length === 1 && a[0] !== b[0]) {
        const direct = find(a[0], b[0])
        if (direct.routes.some((r) => sameRoute(st, r))) reason = 'ok'
        else {
          const possible = review(a[0], b[0])
          reason = possible.routes.some((r) => sameRoute(st, r))
            ? 'checkOnly'
            : direct.truncated || possible.truncated
              ? 'truncated'
              : direct.routes.length
                ? 'other'
                : possible.routes.length
                  ? 'hint'
                  : 'none'
        }
      }
      stats.set(reason, (stats.get(reason) ?? 0) + 1)
      const row = button(main, st.id + ' · ' + msg('path.' + reason), () => {
        if (
          reason === 'ambiguous' ||
          !st.id ||
          list(doc, 'st').filter((e) => e.id === st.id).length > 1
        ) {
          edit(st)
          return
        }
        modal.close()
        ctx.selectRoute(st)
      })
      row.className = 'routeResult'
    }
    summary.textContent = [...stats].map(([key, n]) => n + ' ' + msg('path.' + key)).join(' · ')
  })
  audit.id = 'auditRoutes'
  search.oninput = renderList
  category.onchange = () => {
    if (!canLeave()) {
      category.value = tag
      return
    }
    tag = category.value
    search.value = ''
    mark = undefined
    refresh()
    first()
  }
  function first() {
    const first = list(doc, tag)[0]
    if (first) edit(first)
    else edit(undefined, freshNode(doc, tag, ctx.level))
  }
  let serial = 0
  function input(parent: HTMLElement, node: Element, key: string, locked = false) {
    const label = el('label', parent, fieldName(key)),
      initial = attr(node, key) ?? ''
    const group = node.tagName
    const rule =
      group === 'bk' && Object.hasOwn(settings, key) ? settings[key as BlockKey] : undefined
    const opts = flags.has(key)
      ? ['true', 'false']
      : Array.isArray(rule)
        ? rule
        : words(choices[group + '.' + key] || choices[key] || '')
    const control = opts.length ? el('select', label) : el('input', label)
    control.name = key
    control.disabled = locked
    let help = t('obj.field', { name: fieldName(key), tag: group, key })
    if (multiple.has(key)) help += ' ' + t('obj.list')
    if (['bkaside', 'bkbside'].includes(key)) help += ' ' + t('obj.side')
    const fieldHelp: Record<string, string> = {
      fbplusid: 'sensorHint',
      fbminid: 'sensorHint',
      byroute: 'routeHint',
      action: 'eventHint',
      preferred: 'preferenceHint',
      cmd: 'cmdHint',
    }
    if (group === 'st') fieldHelp.speed = 'speedHint'
    if (group !== 'fb') fieldHelp.addr = 'addrHint'
    const hint = fieldHelp[key] ? nameOf(fieldHelp[key]) : msg('help.' + (rule ? 'bk.' : '') + key)
    describe(control, hint.startsWith('help.') ? help : hint + ' · ' + help)
    if (control instanceof HTMLSelectElement) {
      control.add(new Option('—', ''))
      for (const opt of new Set([...opts, initial].filter(Boolean))) {
        const text = msg('choice.' + opt)
        const side = ['bkaside', 'bkbside'].includes(key)
        const caption = side
          ? opt === 'true'
            ? '+'
            : '−'
          : text.startsWith('choice.')
            ? opt
            : text
        control.add(new Option(caption, opt))
      }
    } else {
      const max = typeof rule === 'number' ? rule : limit(key)
      if (max !== undefined && (!initial || /^\d+$/.test(initial))) {
        control.type = 'number'
        control.min = '0'
        control.max = String(max)
      }
      const kind = target(node, key)
      if (kind || key === 'iid' || key === 'oid' || (key === 'type' && group === 'ac')) {
        const suggestions = el('datalist', label)
        suggestions.id = 'objIds' + ++serial
        control.setAttribute('list', suggestions.id)
        const candidates = kind
          ? list(doc, kind).map((e) => e.id)
          : key === 'iid'
            ? [...doc.querySelectorAll('[iid]')].map((e) => attr(e, 'iid')!)
            : key === 'oid'
              ? types.flatMap((k) => list(doc, k).map((e) => e.id))
              : words('ext sw sg co st bk vr sc')
        if (kind === 'bk') candidates.push(...list(doc, 'sb').map((e) => e.id))
        if (key === 'from' || key === 'byroute') candidates.unshift('all', 'all-reverse')
        for (const id of new Set(candidates.filter(Boolean))) suggestions.append(new Option(id, id))
      }
    }
    control.value = initial
    control.oninput = () => {
      setValue(node, key, control.value)
      dirty = true
    }
    control.onchange = control.oninput
    return control
  }
  function grid(parent: HTMLElement, node: Element, keys: string[], locked = false) {
    const wrap = el('div', parent)
    wrap.className = 'objFields'
    for (const key of keys) input(wrap, node, key, locked && key === 'id')
    return wrap
  }
  function valid() {
    for (const c of main.querySelectorAll<HTMLInputElement>('input,select')) {
      if (!c.checkValidity()) {
        for (let p = c.parentElement; p; p = p.parentElement)
          if (p instanceof HTMLDetailsElement) p.open = true
        c.reportValidity()
        return false
      }
    }
    return true
  }
  let routeRefresh: (() => void) | undefined
  function childSections(host: HTMLElement, node: Element) {
    for (const key of words(children[node.tagName] || '')) {
      const listRows = () => [...node.children].filter((c) => c.tagName === key)
      const part = section(host, nameOf(key))
      part.dataset.child = key
      const panel = el('div', part)
      const copyArea = el('div', part)
      if (key === 'swcmd') {
        commandCopy(copyArea, node, () => {
          dirty = true
          redraw()
          routeRefresh?.()
        })
      }
      const plus = button(part, '＋ ' + t('obj.add'), () => {
        const child = freshNode(doc, key, ctx.level)
        node.append(child)
        dirty = true
        redraw()
        routeRefresh?.()
        panel.querySelector<HTMLInputElement>('.objCard:last-child [name=id]')?.focus()
      })
      function redraw() {
        panel.replaceChildren()
        const items = listRows()
        part.querySelector('summary')!.textContent = nameOf(key) + ' · ' + items.length
        copyArea.hidden = !!items.length
        plus.hidden = ['color', 'accessoryctrl'].includes(key) && items.length > 0
        items.forEach((child, i) => {
          const card = el('div', panel)
          card.className = 'objCard'
          const actions = el('div', card)
          el('strong', actions, String(i + 1))
          button(actions, '↑', () => {
            items[i - 1].before(child)
            dirty = true
            redraw()
          }).disabled = i === 0
          button(actions, '↓', () => {
            items[i + 1].after(child)
            dirty = true
            redraw()
          }).disabled = i === items.length - 1
          button(actions, t('obj.remove'), () => {
            child.remove()
            dirty = true
            redraw()
            routeRefresh?.()
          })
          const keys = words(fields[key])
          if (key === 'swcmd' || key === 'fbevent') {
            const core =
              key === 'swcmd' ? ['id', 'cmd', 'type'] : ['id', 'action', 'from', 'byroute']
            grid(card, child, core)
            grid(
              section(card, t('fast.advanced')),
              child,
              keys.filter((k) => !core.includes(k)),
            )
          } else grid(card, child, keys)
          childSections(card, child)
        })
      }
      redraw()
    }
  }
  function edit(source?: Element, node = source!.cloneNode(true) as Element) {
    reset()
    routeRefresh = undefined
    mark = source
    tag = node.tagName
    refresh()
    const links = source ? ctx.links(source) : []
    const actions = el('div', main)
    actions.className = 'objActions'
    el('strong', actions, nameOf(tag) + ' · ' + (node.id || t('obj.new')))
    function locate(e: Element) {
      if (!canLeave()) return
      modal.close()
      ctx.locate(e)
    }
    if (source) {
      if (visible().includes(source)) button(actions, t('obj.show'), () => locate(source))
      if (tag === 'st')
        button(actions, t('routes'), () => {
          if (canLeave()) {
            modal.close()
            ctx.selectRoute(source)
          }
        })
      if (tag === 'bk' && visible().includes(source) && attr(source, 'virtual') !== 'true') {
        button(actions, t('series'), () => {
          if (!canLeave()) return
          reset()
          apply.hidden = false
          seriesForm(form(), source, (nodes) => {
            ctx.change(() => nodes.forEach(appendObject), t('series'))
            search.value = ''
            edit(nodes[0])
            status.textContent = t('obj.saved')
          })
        }).id = 'createSeries'
      }
      button(actions, t('obj.copy'), () => {
        if (!canLeave()) return
        const copy = source.cloneNode(true) as Element
        copy.id = ''
        edit(undefined, copy)
      })
      const remove = button(actions, t('obj.remove'), () => {
        if (ctx.links(source).length || !confirm(t('obj.confirm', { id: source.id }))) return
        if (!ctx.backup()) {
          error(t('obj.locked'))
          return
        }
        ctx.change(() => source.remove(), t('obj.remove'))
        search.value = ''
        refresh()
        first()
      })
      remove.disabled =
        !!links.length || list(doc, tag).filter((e) => e.id === source.id).length > 1
      if (remove.disabled) remove.title = t('obj.locked')
      if (links.length)
        el('p', section(main, t('obj.ref') + ' · ' + links.length), links.join(' · '))
    }
    if (tag === 'ac') el('p', main, t('obj.script'))
    if (tag === 'bk' && !source) el('p', main, t('fast.blockTip')).className = 'quickHint'
    const used = new Set<string>()
    const childrenArea = document.createElement('div')
    function renderChildren() {
      childrenArea.replaceChildren()
      childSections(childrenArea, node)
    }
    if (tag === 'st') {
      const basic = section(main, t('fast.rBasic'), true)
      const endpoints = ['bka', 'bkaside', 'bkb', 'bkbside']
      grid(basic, node, endpoints)
      const names = ['id', 'speed', 'preferred']
      grid(basic, node, names, !!links.length)
      for (const key of [...endpoints, ...names]) used.add(key)
      routeRefresh = routeSetup(basic, node, visible(), !source, () => {
        dirty = true
        renderChildren()
        const switches = childrenArea.querySelector<HTMLDetailsElement>('[data-child=swcmd]')!
        switches.open = !!node.querySelector('swcmd')
      })
      const report = el('p', main)
      button(main, t('obj.routeCheck'), () => {
        const nodes = visible(),
          block = (key: string) =>
            nodes.find((e) => ['bk', 'sb'].includes(e.tagName) && e.id === attr(node, key))
        const a = block('bka'),
          b = block('bkb')
        const result = a && b && routeIndex(nodes)(a, b)
        report.textContent = t(
          result?.routes.some((r) => sameRoute(node, r)) ? 'obj.ok' : 'obj.mismatch',
        )
      })
    }
    const sections = groups(tag)
    if (tag === 'bk') {
      sections.general = 'id desc len smallsymbol embeddedfb fbplusid fbminid'
      sections.blockMore = words(fields.bk)
        .filter((k) => !words(sections.general).includes(k))
        .join(' ')
    }
    for (const [key, value] of Object.entries(sections)) {
      const keys = words(value).filter((k) => !used.has(k))
      keys.forEach((k) => used.add(k))
      const title = key === 'blockMore' ? t('fast.blockMore') : msg('group.' + key)
      const part = section(
        main,
        tag === 'st' && key === 'general'
          ? t('fast.rDetails')
          : title.startsWith('group.')
            ? nameOf(key)
            : title,
        tag !== 'st' &&
          (key === 'general' ||
            (!source && key === 'position') ||
            (tag === 'fb' && key === 'hardware')),
      )
      grid(part, node, keys, !!links.length)
      if (tag === 'st' && key === 'general') part.before(childrenArea)
    }
    const extra = node
      .getAttributeNames()
      .filter((k) => !used.has(k) && /^[a-zA-Z][a-zA-Z0-9_]*$/.test(k))
    if (extra.length) {
      const part = section(main, t('obj.other'))
      const table = el('dl', part)
      for (const key of extra) {
        el('dt', table, key)
        el('dd', table, attr(node, key) ?? '')
      }
    }
    let mate: Element | undefined
    if (source && isConnector(source)) {
      const peers = visible().filter((e) => e !== source && isConnector(e))
      const pair = section(main, t('obj.connections'), true)
      const choose = el('select', pair)
      describe(choose, t('obj.connections'))
      choose.add(new Option('—', ''))
      peers.forEach((e, i) =>
        choose.add(
          new Option(
            e.id + ' · Z' + (attr(e, 'z') || 0) + ' · #' + (attr(e, 'tknr') || '—'),
            String(i),
          ),
        ),
      )
      const found = peers.filter(
        (e) => attr(e, 'tknr') === attr(source, 'tknr') && Number(attr(e, 'tknr')) >= 20,
      )
      if (found.length === 1) {
        choose.value = String(peers.indexOf(found[0]))
        button(pair, t('obj.mate'), () => locate(found[0]))
      }
      button(pair, t('obj.pair'), () => {
        if (!choose.value || !isConnector(node))
          return error(t('obj.bad', { field: t('obj.connections') }))
        const selected = peers[+choose.value]
        if (
          [source, selected].some(
            (e) =>
              Number(attr(e, 'tknr')) >= 20 &&
              peers
                .concat(source)
                .some((p) => p !== source && p !== selected && attr(e, 'tknr') === attr(p, 'tknr')),
          )
        )
          return error(t('obj.pairOccupied'))
        const n = availablePair(visible(), source, selected)
        mate = selected
        choose.disabled = true
        node.setAttribute('tknr', n)
        main.querySelector<HTMLInputElement>('[name=tknr]')!.value = n
        main.querySelector<HTMLInputElement>('[name=tknr]')!.disabled = true
        dirty = true
        status.textContent = source.id + ' ↔ ' + mate.id + ' · #' + n
      })
    }
    let pending: Element[] = []
    if (tag === 'bk') {
      const part = section(main, t('obj.preset'))
      main.querySelector(':scope > details:has([name=len])')?.after(part)
      el('p', part, t('obj.sensorNote'))
      const pendingArea = el('div', part)
      const prepare = button(part, t('obj.addPair'), () => {
        if (!node.id) return error(t('obj.invalid'))
        if (node.querySelector('fbevent') || attr(node, 'fbplusid') || attr(node, 'fbminid'))
          return error(t('obj.sensorConflict'))
        pending = sensorPair(node, [node.id + '+', node.id + '-'])
        for (const fb of pending) grid(pendingArea, fb, ['id', 'iid', 'bus', 'addr'], true)
        for (const key of ['embeddedfb', 'fbplusid', 'fbminid']) {
          const field = main.querySelector<HTMLInputElement>('[name=' + key + ']')!
          field.value = attr(node, key)!
          field.disabled = true
        }
        main.querySelector<HTMLInputElement>('[name=id]')!.disabled = true
        dirty = true
        prepare.disabled = true
        childrenArea.replaceChildren()
        childSections(childrenArea, node)
      })
    }
    if (tag !== 'st') main.append(childrenArea)
    renderChildren()
    apply.hidden = false
    onward.onclick = () => save(following())
    updateNext()
    apply.onclick = () => save()
    function save(next?: Element) {
      if (!valid()) return
      if (source && node.isEqualNode(source) && !pending.length && !mate) {
        dirty = false
        if (next) edit(next)
        status.textContent = t('obj.saved')
        return
      }
      const issue =
        validation(node, source, visible()) ||
        pending.map((fb) => validation(fb, undefined, visible())).find(Boolean)
      if (issue) return error(issue)
      if (source?.id !== node.id && node.id.trim() !== node.id && !confirm(t('obj.spaces'))) return
      if (mate && (!isConnector(node) || Number(attr(node, 'tknr')) < 20))
        return error(t('obj.bad', { field: 'tknr' }))
      ctx.change(() => {
        if (source) source.replaceWith(node)
        else appendObject(node)
        pending.forEach(appendObject)
        if (mate) mate.setAttribute('tknr', attr(node, 'tknr')!)
      }, t('objectsTitle'))
      if (!filtered().includes(node) && !next) search.value = ''
      edit(next || node)
      status.textContent = t('obj.saved')
    }
  }
  function interfaces() {
    reset()
    el('p', main, t('obj.interfaceInfo'))
    const devices = types.filter((k) => groups(k).hardware).flatMap((k) => list(doc, k))
    for (const id of new Set(devices.map((n) => attr(n, 'iid') || ''))) {
      const targets = devices.filter((n) => (attr(n, 'iid') || '') === id)
      const part = section(main, (id || t('obj.interfaceDefault')) + ' · ' + targets.length)
      const next = el('input', part)
      describe(next, t('interfaceId'))
      next.value = id
      next.maxLength = 80
      next.oninput = () => (dirty = true)
      button(part, t('action.apply'), () => {
        if (next.value.trim() !== next.value) return error(t('obj.invalidId'))
        if (next.value === id || !confirm(t('obj.interfaceChange', { count: targets.length })))
          return
        ctx.change(
          () => targets.forEach((e) => setValue(e, 'iid', next.value)),
          t('obj.interfaces'),
        )
        interfaces()
      })
      for (const node of targets)
        button(part, nameOf(node.tagName) + ' · ' + node.id, () => {
          if (canLeave()) edit(node)
        })
    }
    if (!devices.length) el('p', main, t('obj.empty'))
  }
  function bulk(nodes: Element[]) {
    reset()
    el('p', main, t('obj.batchNote', { n: nodes.length }))
    el('p', section(main, t('obj.preview')), nodes.map((node) => node.id).join(' · '))
    const key = el('select', main)
    describe(key, t('obj.batch'))
    const area = el('div', main)
    for (const [group, keys] of Object.entries(groups(tag)))
      if (group !== 'position')
        for (const k of words(keys))
          if (
            ![
              'id',
              'type',
              'tknr',
              'bka',
              'bkb',
              'smallsymbol',
              'cx',
              'cy',
              'fbplusid',
              'fbminid',
            ].includes(k)
          )
            key.add(new Option(fieldName(k), k))
    const draft = doc.createElement(tag)
    function show() {
      area.replaceChildren()
      input(area, draft, key.value)
    }
    key.onchange = show
    show()
    apply.hidden = false
    apply.onclick = () => {
      if (
        !valid() ||
        !confirm(
          t('obj.batchNote', { n: nodes.length }) +
            ' ' +
            fieldName(key.value) +
            ' → ' +
            (attr(draft, key.value) || '—'),
        )
      )
        return
      const drawn = visible()
      for (const source of nodes) {
        const copy = source.cloneNode(true) as Element
        setValue(copy, key.value, attr(draft, key.value) || '')
        const issue = validation(copy, source, drawn)
        if (issue) return error(source.id + ' · ' + issue)
      }
      ctx.change(
        () => nodes.forEach((n) => setValue(n, key.value, attr(draft, key.value) || '')),
        t('obj.batch'),
      )
      refresh()
      first()
    }
  }
  function assist() {
    reset()
    mark = undefined
    renderList()
    search.disabled = true
    const { links, routes, review } = layoutSuggestions(doc, visible())
    el('h2', main, t('assistant'))
    el('p', main, t('assistant.intro'))
    const selected = new Set<Proposal>()
    const update = () => {
      dirty = selected.size > 0
      apply.disabled = !dirty
      status.textContent =
        t('assistant.selected') + ' · ' + selected.size + ' / ' + (links.length + routes.length)
    }
    function group(title: string, hint: string, items: Proposal[]) {
      const part = section(main, title + ' · ' + items.length, !!items.length)
      el('p', part, hint)
      if (!items.length) return
      const header = el('label', part, t('assistant.all'))
      const all = el('input', header)
      all.type = 'checkbox'
      describe(all, title + ' · ' + t('assistant.all'))
      const boxes = items.map((item) => {
        const row = el('label', part)
        row.className = 'objPath'
        const box = el('input', row)
        box.type = 'checkbox'
        describe(box, item.label)
        el('span', row, item.label)
        box.onchange = () => {
          if (box.checked) selected.add(item)
          else selected.delete(item)
          const count = boxes.filter((e) => e.checked).length
          all.checked = count === boxes.length
          all.indeterminate = count > 0 && !all.checked
          update()
        }
        return box
      })
      all.onchange = () => {
        boxes.forEach((box, i) => {
          box.checked = all.checked
          if (all.checked) selected.add(items[i])
          else selected.delete(items[i])
        })
        update()
      }
    }
    group(t('assistant.links'), t('assistant.note'), links)
    group(t('routes'), t('assistant.routes'), routes)
    if (review.size)
      el('p', section(main, t('assistant.review') + ' · ' + review.size), [...review].join(', '))
    apply.hidden = false
    update()
    apply.onclick = () => {
      if (!selected.size) return
      ctx.change(() => {
        for (const item of selected) item.apply()
      }, t('assistant'))
      refresh()
      first()
      status.textContent = t('obj.saved') + ' · ' + selected.size
    }
  }
  function discover() {
    reset()
    const all = visible(),
      find = routeIndex(all)
    el('p', main, t('routeScope'))
    const existing = list(doc, 'st')
    const routes: Element[] = []
    const options = new Map<string, HTMLInputElement[]>()
    const allChoices = button(main, t('obj.batchSelect'), () => {
      for (const choices of options.values()) if (choices.length === 1) choices[0].checked = true
    })
    let truncated = false
    const counts = new Map<string, number>()
    function slot(e: Element) {
      return (e.tagName === 'sb' ? 'bk' : e.tagName) + ':' + e.id
    }
    for (const e of ['bk', 'sb', 'sw'].flatMap((k) => list(doc, k)))
      counts.set(slot(e), (counts.get(slot(e)) || 0) + 1)
    const unique = (e: Element) => e.id && counts.get(slot(e)) === 1
    for (const a of all.filter((e) => ['bk', 'sb'].includes(e.tagName))) {
      const result = find(a)
      truncated ||= result.truncated
      for (const route of result.routes) {
        if (!route.path.filter((e) => ['sw', 'bk', 'sb'].includes(e.tagName)).every(unique))
          continue
        const st = routeNode(doc, route)
        if (
          existing.some(
            (e) =>
              e.id === st.id ||
              ['bka', 'bkb', 'bkaside', 'bkbside'].every((k) => attr(e, k) === attr(st, k)),
          )
        )
          continue
        const row = el('label', main)
        row.className = 'objPath'
        const box = el('input', row)
        box.type = 'checkbox'
        box.value = String(routes.length)
        describe(box, st.id)
        const related = options.get(st.id) ?? []
        related.push(box)
        options.set(st.id, related)
        if (related.length > 1) for (const peer of related) peer.title = t('obj.ambiguous')
        box.onchange = () => {
          if (box.checked) for (const peer of related) if (peer !== box) peer.checked = false
        }
        routes.push(st)
        el('span', row, [st.id, ...route.commands.map((c) => c.id + ' ' + c.cmd)].join(' · '))
      }
    }
    allChoices.disabled = !routes.length
    status.textContent =
      String(routes.length) + ' ' + t('routes') + (truncated ? ' · ' + t('routeSearchStop') : '')
    apply.hidden = !routes.length
    apply.onclick = () => {
      const chosen = [...main.querySelectorAll<HTMLInputElement>('input:checked')].map(
        (e) => routes[+e.value],
      )
      if (!chosen.length) return
      ctx.change(() => chosen.forEach(appendObject), t('routes'))
      edit(chosen[0])
    }
  }
  file.onchange = async () => {
    if (!file.files?.length) return
    try {
      if (file.files[0].size > 16 * 1024 * 1024) return error(t('obj.fileSize'))
      const ref = parse(await file.files[0].text())
      if (!modal.open || !file.isConnected) return
      const result = comparePlans(doc, ref)
      reset()
      const lines: string[] = []
      for (const key of ['missing', 'extra', 'changed', 'match'] as const) {
        const group = result.filter((e) => e.status === key)
        const part = section(main, nameOf(key) + ' · ' + group.length, key === 'missing')
        for (const row of group) {
          const text = row.id + ' ' + row.keys.join(', ')
          el('p', part, text)
          lines.push(nameOf(key) + ' · ' + text)
        }
      }
      button(main, t('obj.export'), () => {
        const link = el('a', main)
        link.download = 'niceRoc.txt'
        link.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain' }))
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 1000)
        link.remove()
      })
    } catch {
      error(t('invalidPlan'))
    }
  }
  if (mode === 'audit' || mode === 'matrix') tag = 'st'
  if (mode === 'table' && !columns[tag]) {
    tag = 'bk'
    start = undefined
  }
  refresh()
  if (mode === 'assistant') assist()
  else if (mode === 'discover') discover()
  else if (start)
    edit(
      start.parentElement?.parentElement === doc.documentElement ? start : undefined,
      start.cloneNode(true) as Element,
    )
  else first()
  modal.showModal()
  if (mode === 'events' && !eventMatrix.hidden) eventMatrix.click()
  if (mode === 'matrix' && !matrix.hidden) matrix.click()
  if (mode === 'audit' && !audit.hidden) audit.click()
  if (mode === 'table' && !sheet.hidden) sheet.click()
  if (mode === 'series') main.querySelector<HTMLButtonElement>('#createSeries')?.click()
}
