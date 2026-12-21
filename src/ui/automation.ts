import {
  commands,
  addCommands,
  commandKeys,
  parseCommands,
  suggestions,
  validateCommands,
} from '../core/automation'
import {
  events,
  addEvents,
  actions,
  directions,
  EventIssue,
  eventKeys,
  eventSuggestions,
  parseEvents,
  validateEvents,
} from '../core/events'
import { attr } from '../core/geometry'
import { freshNode, setValue, list } from '../core/workspace'
import { t } from '../i18n'
import { button, el, describe, section } from './objectControls'

type Form = {
  host: HTMLElement
  apply: HTMLButtonElement
  status: HTMLElement
  visible: Element[]
  changed: () => void
}
export function matrixForm(
  { host, apply, status, visible, changed }: Form,
  doc: XMLDocument,
  targets: Element[],
  label: (k: string) => string,
  save: (changes: Map<Element, Element>) => void,
  isEvent = false,
) {
  const keys = isEvent ? eventKeys : commandKeys
  const children = isEvent ? events : commands
  const append = isEvent ? addEvents : addCommands
  const parse = isEvent ? parseEvents : parseCommands
  const item = t(isEvent ? 'obj.fb' : 'obj.sw')
  const count = t(isEvent ? 'events.count' : 'matrix.count')
  const help = t(isEvent ? 'events.help' : 'matrix.help')
  const drafts = new Map(targets.map((e) => [e, e.cloneNode(true) as Element]))
  const dirty = new Map<Element, Element>()
  const touch = (st: Element) => {
    changed()
    dirty.set(st, drafts.get(st)!)
    confirmed.checked = false
  }
  const note = (text: string, error = false) => {
    status.textContent = text
    status.className = error ? 'error' : ''
  }
  el('h2', host, t(isEvent ? 'events' : 'matrix'))
  el('p', host, t(isEvent ? 'events.note' : 'matrix.note'))
  const tools = el('div', host),
    paste = section(host, t('matrix.paste'))
  el('p', paste, help)
  const area = el('textarea', paste)
  area.id = isEvent ? 'eventPaste' : 'commandPaste'
  describe(area, help)
  area.oninput = changed
  button(paste, t('matrix.preview'), () => {
    try {
      const batch = parse(doc, targets, area.value)
      for (const st of batch.keys())
        if (children(drafts.get(st)!).length)
          throw Error(t(isEvent ? 'events.line' : 'matrix.line') + ' · ' + st.id)
      for (const [st, node] of batch) {
        drafts.set(st, node)
        touch(st)
      }
      paste.open = false
      area.value = ''
      render()
      note(count + ' · ' + batch.size)
    } catch (e) {
      note((e as Error).message, true)
    }
  }).id = isEvent ? 'stageEvents' : 'stageCommands'
  const suggest = button(tools, t(isEvent ? 'events.suggest' : 'matrix.suggest'), () => {
    let n = 0
    for (const [st, rows] of isEvent
      ? eventSuggestions(doc, targets)
      : suggestions(doc, visible, targets)) {
      const draft = drafts.get(st)!
      if (children(draft).length) continue
      append(draft, ...rows)
      touch(st)
      n++
    }
    render()
    note(count + ' · ' + n)
  })
  suggest.id = isEvent ? 'suggestEvents' : 'suggestCommands'
  if (isEvent) suggest.title = t('events.hint')
  const rowsFor = isEvent
    ? events
    : (e: Element) => commands(e).filter((c) => (attr(c, 'type') || 'sw') === 'sw')
  button(tools, t('sheet.copy'), async () => {
    const data = Array.from(drafts.values())
      .flatMap((e) =>
        rowsFor(e).map((row) => [e.id, ...keys.map((k) => attr(row, k) ?? '')].join('\t')),
      )
      .join('\n')
    try {
      await navigator.clipboard.writeText(data)
      note(t('matrix.copied'))
    } catch {
      const copy = el('textarea', tools)
      copy.readOnly = true
      describe(copy, t('matrix.manual'))
      copy.value = data
      copy.select()
      copy.onblur = () => copy.remove()
      note(t('matrix.manual'))
    }
  })
  const check = el('label', tools, t('matrix.repeat')),
    confirmed = el('input', check)
  confirmed.type = 'checkbox'
  describe(confirmed, t('matrix.repeat'))
  if (isEvent) check.remove()
  const options = new Map<string, string>()
  function datalist(key: string, id: string, tags: string[], defaults: string[] = []) {
    const choices = el('datalist', host)
    choices.id = id
    options.set(key, id)
    for (const value of [...defaults, ...tags.flatMap((tag) => list(doc, tag).map((n) => n.id))])
      el('option', choices).value = value
  }
  if (isEvent) {
    datalist('id', 'eventSensors', ['fb'])
    datalist('from', 'eventOrigins', ['bk', 'sb'], directions)
    const routes = list(doc, 'st')
    for (const [i, block] of targets.entries()) {
      const id = 'eventRoutes' + i
      datalist(
        id,
        id,
        [],
        [...directions, ...routes.filter((r) => attr(r, 'bkb') === block.id).map((r) => r.id)],
      )
    }
    options.set('byroute', 'eventRoutes')
  } else datalist('id', 'commandSwitches', ['sw'])
  const scroll = el('div', host)
  scroll.className = 'gridScroll'
  const grid = el('table', scroll)
  grid.id = 'objectSheet'
  const head = grid.createTHead().insertRow()
  for (const name of [t(isEvent ? 'obj.bk' : 'obj.st'), item, ...keys.slice(1).map(label), ''])
    el('th', head, name)
  const body = grid.createTBody()
  const rowElements = new Map<Element, HTMLTableRowElement>()
  function render() {
    rowElements.clear()
    body.replaceChildren()
    for (const [blockIndex, st] of targets.entries()) {
      const draft = drafts.get(st)!
      const existing = rowsFor(st).length,
        rows = rowsFor(draft)
      for (const [i, row] of (rows.length ? rows : [undefined]).entries()) {
        const tr = body.insertRow(),
          th = el('th', tr, st.id)
        if (!row || i === rows.length - 1) {
          const add = button(th, '＋', () => {
            const index = tr.rowIndex - 1 + (row ? 1 : 0)
            append(draft, freshNode(doc, isEvent ? 'fbevent' : 'swcmd', 0))
            touch(st)
            render()
            body.querySelectorAll('tr')[index]?.querySelector('input')?.focus()
          })
          describe(add, t(isEvent ? 'events.add' : 'matrix.add') + ' · ' + st.id)
        }
        if (!row) continue
        rowElements.set(row, tr)
        for (const [j, key] of keys.entries()) {
          const td = tr.insertCell(),
            value = attr(row, key) ?? ''
          const field = options.has(key) || key === 'mode' ? el('input', td) : el('select', td)
          if (field instanceof HTMLSelectElement) {
            const values =
              j === 1
                ? isEvent
                  ? actions
                  : ['straight', 'turnout', 'left', 'right']
                : ['', 'true', 'false']
            for (const option of new Set([...values, value]))
              field.add(new Option(option || '—', option))
          } else if (options.has(key))
            field.setAttribute('list', options.get(key)! + (key === 'byroute' ? blockIndex : ''))
          field.value = value
          const hint =
            !isEvent || !j
              ? ''
              : j === 1
                ? t('obj.eventHint')
                : j < 4
                  ? t('obj.routeHint')
                  : t('events.flags')
          describe(field, [st.id, j ? label(key) : item, hint].filter(Boolean).join(' · '))
          field.dataset.key = key
          if (key === 'from')
            field.onchange = () => {
              const linked = tr.querySelector<HTMLInputElement>('[data-key=byroute]')
              if (
                linked &&
                directions.includes(field.value) &&
                directions.includes(linked.value) &&
                linked.value !== field.value
              ) {
                linked.value = field.value
                linked.dispatchEvent(new Event('input'))
              }
            }
          field.oninput = () => {
            field.removeAttribute('aria-invalid')
            setValue(row, key, field.value)
            touch(st)
            field.classList.add('edited')
          }
        }
        if (i >= existing)
          describe(
            button(tr.insertCell(), '×', () => {
              row.remove()
              touch(st)
              render()
            }),
            t('matrix.remove'),
          )
      }
    }
  }
  render()
  apply.onclick = () => {
    try {
      if (area.value) throw Error(t('matrix.preview'))
      if (isEvent) validateEvents(doc, dirty)
      else validateCommands(doc, dirty, confirmed.checked)
      if (dirty.size) save(dirty)
      else note(count + ' · 0')
    } catch (e) {
      if (e instanceof EventIssue) {
        const field = rowElements
          .get(e.row)
          ?.querySelector<HTMLElement>('[data-key="' + e.key + '"]')
        field?.setAttribute('aria-invalid', 'true')
        field?.focus()
      }
      note((e as Error).message, true)
    }
  }
}
