import { attr } from '../core/geometry'
import { pairCandidates, previewPairs, reusableCommands, routeId } from '../core/quickSetup'
import { routeIndex, routeNode } from '../core/routes'
import { list } from '../core/workspace'
import { t } from '../i18n'
import { el, button, describe, section } from './objectControls'

type Proposal = ReturnType<typeof previewPairs>
export function pairSetup(
  doc: XMLDocument,
  host: HTMLElement,
  blocks: Element[],
  apply: HTMLButtonElement,
  status: HTMLElement,
  changed: () => void,
  save: (proposal: Proposal) => void,
) {
  el('h2', host, t('fast.pairTitle'))
  el('p', host, t('fast.pairGuide'))
  const config = el('div', host)
  config.className = 'objFields'
  function field(label: string, id: string, numeric = false) {
    const f = el('input', el('label', config, label))
    f.id = id
    describe(f, label)
    if (numeric) {
      f.type = 'number'
      f.min = '0'
      f.max = '2147483647'
    }
    return f
  }
  const start = field(t('fast.addr'), 'pairStart', true)
  start.min = '1'
  const iid = field(t('interfaceId'), 'pairInterface')
  const ids = el('datalist', config)
  ids.id = 'pairInterfaces'
  iid.setAttribute('list', ids.id)
  for (const id of new Set(list(doc, 'fb').map((e) => attr(e, 'iid'))))
    if (id) ids.append(new Option(id, id))
  const bus = field('Bus', 'pairBus', true)
  bus.value = '0'
  const eligible = pairCandidates(doc)
  const toggles = el('div', host)
  toggles.className = 'objActions pairActions'
  const toggle = button(toggles, t('fast.all'), () => {
    const all = entries.every((e) => e.box.disabled || e.box.checked)
    for (const { box } of entries) if (!box.disabled) box.checked = !all
    changed()
    update()
  })
  el('span', toggles, t('fast.pairPreview'))
  const table = el('div', host)
  table.className = 'pairTable'
  const heading = el('div', table)
  for (const text of [t('ui.block'), t('fast.plus'), t('fast.minus')]) el('strong', heading, text)
  const entries = blocks.map((block) => {
    const row = el('label', table)
    const caption = el('span', row)
    const box = el('input', caption)
    box.type = 'checkbox'
    box.disabled = !eligible.has(block)
    describe(box, block.id)
    el('span', caption, block.id + ' · Z' + (attr(block, 'z') || 0))
    if (box.disabled) row.className = 'unavailable'
    return { block, box, plus: el('span', row), minus: el('span', row) }
  })
  el('p', host, t('fast.eligible'))
  function update() {
    const selected = entries.filter((e) => e.box.checked)
    toggle.disabled = !entries.some((e) => !e.box.disabled)
    toggle.textContent = t(
      entries.every((e) => e.box.disabled || e.box.checked) ? 'fast.none' : 'fast.all',
    )
    for (const e of entries) {
      e.plus.textContent = e.box.disabled ? '—' : ''
      e.minus.textContent = e.plus.textContent
    }
    apply.disabled = true
    status.className = ''
    try {
      if (bus.validity.badInput) throw Error(t('fast.limit'))
      const plan = previewPairs(
        doc,
        selected.map((e) => e.block),
        iid.value.trim(),
        Number(bus.value),
        start.valueAsNumber,
      )
      plan.forEach(({ sensors }, i) => {
        const { plus, minus } = selected[i]
        ;[plus, minus].forEach(
          (cell, j) => (cell.textContent = sensors[j].id + ' → ' + attr(sensors[j], 'addr')),
        )
      })
      status.textContent = t('fast.count', {
        n: plan.length,
        s: plan.length * 2,
        e: plan.length * 4,
      })
      apply.disabled = false
      apply.onclick = () => save(plan)
    } catch (e) {
      if (selected.length && start.value) status.className = 'error'
      status.textContent = (e as Error).message
    }
  }
  for (const root of [config, table])
    root.oninput = () => {
      changed()
      update()
    }
  update()
  start.focus()
}

function commandsText(commands: Element[]) {
  return commands
    .map((e) => {
      const cmd = attr(e, 'cmd')
      return (
        e.id +
        ' ' +
        (cmd === 'straight' ? t('ui.straight') : cmd === 'turnout' ? t('ui.turnout') : cmd)
      )
    })
    .join(' · ')
}
export function commandCopy(host: HTMLElement, node: Element, done: () => void) {
  const routes = list(node.ownerDocument, 'st').filter(
    (e) => e.id !== node.id && reusableCommands(e).length,
  )
  if (!routes.length) return
  const panel = section(host, t('fast.routeCopy'))
  el('p', panel, t('fast.routeCopyHint'))
  const choose = el('select', panel)
  describe(choose, t('fast.routeCopy'))
  choose.add(new Option('—', ''))
  routes.forEach((r, i) => choose.add(new Option(r.id, String(i))))
  const preview = el('p', panel)
  const insert = button(panel, t('fast.takeCommands'), () => {
    if (!choose.value || node.querySelector('swcmd')) return
    for (const cmd of reusableCommands(routes[+choose.value])) node.append(cmd.cloneNode(true))
    done()
  })
  insert.disabled = true
  choose.onchange = () => {
    insert.disabled = !choose.value
    preview.textContent = choose.value ? commandsText(reusableCommands(routes[+choose.value])) : ''
  }
}

// Changes go only to the detached draft. Never replace user-entered commands.
export function routeSetup(
  host: HTMLElement,
  node: Element,
  nodes: Element[],
  suggest: boolean,
  redraw: () => void,
) {
  const doc = node.ownerDocument
  const panel = el('div', host)
  panel.className = 'pathAssist'
  const info = el('p', panel)
  info.setAttribute('role', 'status')
  const controls = el('div', panel)
  controls.className = 'objActions'
  const variants = el('select', controls)
  describe(variants, t('routeVariant'))
  const input = (key: string) =>
    host.querySelector<HTMLInputElement | HTMLSelectElement>('[name=' + key + ']')!
  const set = (key: string, value: string) => {
    const control = input(key)
    control.value = value
    control.dispatchEvent(new Event('input', { bubbles: true }))
  }
  const name = button(controls, t('fast.rID'), () => set('id', routeId(node)))
  const adopt = button(controls, t('fast.rTake'), () => {
    const choice = options[variants.selectedIndex]
    if (!choice || node.querySelector('swcmd')) return
    set('bkaside', attr(choice, 'bkaside')!)
    set('bkbside', attr(choice, 'bkbside')!)
    if (!node.id) set('id', choice.id)
    node.append(...choice.children)
    redraw()
    variants.hidden = adopt.hidden = true
    info.textContent = t('fast.rReview')
  })
  adopt.className = 'active'
  let options: Element[] = []
  const blocks = nodes.filter((e) => ['bk', 'sb'].includes(e.tagName))
  let find: ReturnType<typeof routeIndex> | undefined
  function refresh() {
    const a = blocks.filter((e) => e.id === attr(node, 'bka')),
      b = blocks.filter((e) => e.id === attr(node, 'bkb'))
    name.hidden = variants.hidden = adopt.hidden = true
    if (!attr(node, 'bka') || !attr(node, 'bkb')) {
      info.textContent = t('fast.rGuide')
      return
    }
    if (a.length !== 1 || b.length !== 1 || a[0] === b[0]) {
      info.textContent = t('fast.rConflict')
      return
    }
    name.hidden = !suggest || !!node.id
    if (node.querySelector('swcmd')) {
      info.textContent = t('fast.rManual')
      return
    }
    find ??= routeIndex(nodes)
    options = find(a[0], b[0])
      .routes.filter((r) =>
        r.commands.every((c) => c.id && list(doc, 'sw').filter((s) => s.id === c.id).length === 1),
      )
      .map((r) => routeNode(doc, r))
    if (!options.length) {
      info.textContent = t('fast.rEmpty')
      return
    }
    variants.replaceChildren(
      ...options.map((e, i) => new Option(e.id + ' · ' + (i + 1), String(i))),
    )
    variants.hidden = options.length < 2
    adopt.hidden = false
    describe(adopt, t('fast.rTake'))
    show()
  }
  function show() {
    const choice = options[variants.selectedIndex]
    info.textContent = [choice.id, commandsText([...choice.children])].filter(Boolean).join(' · ')
  }
  variants.onchange = show
  for (const key of ['bka', 'bkb']) input(key).addEventListener('input', refresh)
  input('id').addEventListener('input', refresh)
  for (const key of ['bkaside', 'bkbside'])
    input(key).addEventListener('input', () => {
      info.textContent = t('fast.routeChanged')
      variants.hidden = adopt.hidden = true
    })
  refresh()
  return refresh
}
