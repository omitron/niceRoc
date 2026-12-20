import {
  checkNaming,
  defaults,
  formatName,
  freeTrack,
  nextName,
  reserveMetadata,
  tags,
  type Naming,
  type Tag,
} from '../core/naming'
import { planRename } from '../core/rename'
import type { Inventory } from '../core/project'
import { t } from '../i18n'
import { describeFields } from './help'

const labels = {
  bk: 'tool.bk',
  fb: 'tool.fb',
  sg: 'ui.signal',
  sw: 'ui.turnout',
  tk: 'ui.track',
} as const
const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
function settings(initial: Naming, save: (rules: Naming) => void) {
  const dialog = el('nameDialog') as HTMLDialogElement
  const fields = el('namePatterns')
  fields.replaceChildren()
  for (const tag of tags) {
    const label = document.createElement('label')
    label.textContent = t(labels[tag])
    const control = document.createElement('input')
    control.id = 'pattern-' + tag
    control.dataset.help = 'namePattern'
    label.append(control)
    fields.append(label)
  }
  function read() {
    const rules = {
      ...initial,
      enabled: input('namingEnabled').checked,
      area: input('nameArea').value.trim(),
    }
    for (const tag of tags) rules[tag] = input('pattern-' + tag).value.trim()
    checkNaming(rules)
    return rules
  }
  function preview() {
    const apply = el('saveNames') as HTMLButtonElement
    try {
      const rules = read()
      const block = formatName(rules, 'bk', 1, undefined, 'A')
      el('namesPreview').textContent = tags
        .map((tag) => formatName(rules, tag, 1, block, 'A'))
        .join(' · ')
      apply.disabled = false
    } catch (e) {
      apply.disabled = true
      el('namesPreview').textContent = (e as Error).message
    }
  }
  function fill(rules: Naming) {
    input('namingEnabled').checked = rules.enabled
    input('nameArea').value = rules.area
    for (const tag of tags) input('pattern-' + tag).value = rules[tag]
    preview()
  }
  fill(initial)
  dialog.oninput = preview
  el('resetNames').onclick = () => fill(defaults)
  el('saveNames').onclick = () => {
    const rules = read()
    dialog.close()
    save(rules)
  }
  describeFields(dialog)
  dialog.showModal()
}

const pending = new WeakMap<Element, { old: string; value: string }>()
export function namesPanel(
  doc: XMLDocument,
  items: Element[],
  hardware: Inventory,
  locate: (node: Element) => void,
  commit: (apply: () => Inventory, label: string) => void,
) {
  const rules = hardware.naming ?? defaults
  const type = el('nameType') as HTMLSelectElement
  const tag = (type.value || 'bk') as Tag
  type.replaceChildren(...tags.map((k) => new Option(t(labels[k]), k, false, k === tag)))
  type.onchange = () => namesPanel(doc, items, hardware, locate, commit)
  el('nameRules').onclick = () =>
    settings(rules, (naming) => commit(() => ({ ...hardware, naming }), t('nameRules')))
  const body = el('nameRows')
  body.replaceChildren()
  const rows = new Map<Element, HTMLInputElement>()
  const suggestions = new Map<Element, { label: HTMLSpanElement; button: HTMLButtonElement }>()
  const fill = el('suggestNames') as HTMLButtonElement
  const apply = el('applyNames') as HTMLButtonElement
  const status = el('nameStatus')
  function edits() {
    return new Map(
      [...rows]
        .filter(([node, field]) => field.value !== node.id)
        .map(([node, field]) => [node, field.value]),
    )
  }
  function validate() {
    const changes = edits()
    fill.disabled = true
    for (const [node, field] of rows) {
      const { label, button } = suggestions.get(node)!
      button.disabled = field.value === label.textContent
      if (!button.disabled && field.value === node.id) fill.disabled = false
    }
    apply.disabled = true
    try {
      if (changes.size) planRename(doc, changes, hardware)
      status.textContent = !rows.size
        ? t('nameEmpty')
        : changes.size === 1
          ? t('oneRename')
          : t('nameCount', { count: changes.size })
      apply.disabled = !changes.size
    } catch (e) {
      status.textContent = (e as Error).message
    }
  }
  const nodes = items
    .filter((node) => node.tagName === tag && node.id && node.parentElement?.tagName === tag + 'list')
    .sort(
      (a, b) =>
        Number(a.getAttribute('y')) - Number(b.getAttribute('y')) ||
        Number(a.getAttribute('x')) - Number(b.getAttribute('x')),
    )
  const groups = new Map<number, Element[]>()
  for (const node of nodes) {
    const y = Number(node.getAttribute('y'))
    if (!groups.has(y)) groups.set(y, [])
    groups.get(y)!.push(node)
  }
  el('pairOption').hidden =
    tag !== 'bk' ||
    !rules.bk.includes('{section}') ||
    ![...groups.values()].some((group) => group.length === 2)
  for (const node of nodes) {
    const row = document.createElement('tr')
    const old = document.createElement('th')
    old.scope = 'row'
    old.textContent = node.id
    const suggestion = document.createElement('td')
    const label = document.createElement('span')
    const button = document.createElement('button')
    button.type = 'button'
    button.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>'
    suggestion.append(label, button)
    suggestions.set(node, { label, button })
    const cell = document.createElement('td')
    const field = document.createElement('input')
    field.dataset.help = 'nameNew'
    field.setAttribute('aria-label', t('nameNew') + ' · ' + node.id)
    const draft = pending.get(node)
    field.value = draft?.old === node.id ? draft.value : node.id
    field.oninput = () => {
      pending.set(node, { old: node.id, value: field.value })
      validate()
    }
    rows.set(node, field)
    cell.append(field)
    row.append(old, suggestion, cell)
    body.append(row)
    function focus() {
      body.querySelector('.current')?.classList.remove('current')
      row.classList.add('current')
      locate(node)
    }
    field.onfocus = focus
    button.onclick = () => {
      field.value = label.textContent!
      pending.set(node, { old: node.id, value: field.value })
      field.focus()
      validate()
    }
    row.onclick = (e) => {
      if (e.target !== field && !button.contains(e.target as Node)) field.focus()
    }
  }
  function previewSuggestions() {
    const used = reserveMetadata(
      new Set([...doc.querySelectorAll('plan > * > [id]')].filter((e) => !rows.has(e)).map((e) => e.id)),
      hardware,
    )
    for (const node of nodes) used.delete(node.id)
    let track = 0
    const pair = !el('pairOption').hidden && input('pairNames').checked
    let start = 1
    for (const [node, { label, button }] of suggestions) {
      const block = node.getAttribute('blockid') || rules.area
      const side = ['east', 'south'].includes(node.getAttribute('ori') || '') ? 'M' : 'P'
      let value: string
      if (tag === 'bk') {
        const group = groups.get(Number(node.getAttribute('y')))!
        const section = pair && group.length === 2 ? (group[0] === node ? 'A' : 'B') : ''
        if (section !== 'B') track = freeTrack(rules, used, track + 1)
        value = formatName(rules, tag, track, undefined, section)
        used.add(value)
      } else {
        value = nextName(rules, tag, used, block, side, start)
        if (tag === 'tk' || tag === 'sw') start++
      }
      label.textContent = value
      button.title = t('acceptName', { old: node.id, value })
      button.setAttribute('aria-label', button.title)
    }
    validate()
  }
  input('pairNames').onchange = previewSuggestions
  fill.onclick = () => {
    for (const [node, field] of rows) {
      if (field.value !== node.id) continue
      field.value = suggestions.get(node)!.label.textContent!
      pending.set(node, { old: node.id, value: field.value })
    }
    validate()
  }
  el('clearNames').onclick = () => {
    for (const [node, field] of rows) {
      field.value = node.id
      pending.delete(node)
    }
    validate()
  }
  apply.onclick = () => {
    const changes = edits()
    if (!changes.size) return
    try {
      const run = planRename(doc, changes, hardware)
      commit(() => {
        const result = run()
        nodes.forEach((n) => pending.delete(n))
        return result
      }, t('renameMany'))
    } catch (e) {
      status.textContent = (e as Error).message
    }
  }
  describeFields(body)
  previewSuggestions()
}
