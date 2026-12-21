import { t } from '../i18n'
import { attr } from '../core/geometry'
import { list, setValue } from '../core/workspace'
import { series, increment, columns, checkTable } from '../core/series'
import { el, button, describe } from './objectControls'

type Form = {
  host: HTMLElement
  apply: HTMLButtonElement
  status: HTMLElement
  visible: Element[]
  changed: () => void
}
export function seriesForm(
  { host, apply, status, visible, changed }: Form,
  source: Element,
  save: (nodes: Element[]) => void,
) {
  el('h2', host, t('series') + ' · ' + source.id)
  el('p', host, t('series.guide'))
  const grid = el('div', host)
  grid.className = 'objFields'
  function field(label: string, value: string, id: string, numeric = false) {
    const f = el('input', el('label', grid, label))
    f.id = id
    describe(f, label)
    if (numeric) {
      f.type = 'number'
      f.min = '0'
    }
    f.value = value
    return f
  }
  const doc = source.ownerDocument
  const ids = new Set([...doc.querySelectorAll('plan > * > [id]')].map((e) => e.id))
  let n = 1
  let suggested = source.id + '-01'
  try {
    while (ids.has(increment(source.id, n))) n++
    suggested = increment(source.id, n)
  } catch {
    /* Keep the editable suffix for very long numeric IDs. */
  }
  const sensors = list(doc, 'fb').filter(
    (e) =>
      attr(e, 'blockid') === source.id ||
      [attr(source, 'fbplusid'), attr(source, 'fbminid')].includes(e.id),
  )
  const iid = attr(sensors[0] ?? source, 'iid') || '',
    bus = Number(attr(sensors[0] ?? source, 'bus')) || 0
  const occupied = new Set(
    list(doc, 'fb')
      .filter((e) => (attr(e, 'iid') || '') === iid && Number(attr(e, 'bus')) === bus)
      .map((e) => Number(attr(e, 'addr'))),
  )
  let next = Math.max(0, ...sensors.map((e) => Number(attr(e, 'addr')) || 0)) + 1
  while (next < 2147483647 && (occupied.has(next) || occupied.has(next + 1))) next++
  const first = field(t('series.first'), suggested, 'seriesFirst')
  const count = field(t('series.count'), '1', 'seriesCount', true)
  count.max = '48'
  const gap = field(t('series.step'), '1', 'seriesStep', true)
  const addr = field(t('series.address'), String(next), 'seriesAddr', true)
  const iface = field(t('interfaceId'), iid, 'seriesIID')
  const channel = field('Bus', String(bus), 'seriesBus', true)
  const preview = el('div', host)
  preview.id = 'seriesPreview'
  function update() {
    preview.replaceChildren()
    apply.disabled = true
    try {
      if (addr.validity.badInput) throw Error(t('series.invalid'))
      const rows = series(
        source,
        visible,
        first.value,
        count.valueAsNumber,
        gap.valueAsNumber,
        addr.value,
        iface.value.trim(),
        channel.valueAsNumber,
      )
      for (const node of rows)
        el(
          'div',
          preview,
          node.id +
            ' · ' +
            (node.tagName === 'bk'
              ? 'X ' +
                attr(node, 'x') +
                ' · Y ' +
                attr(node, 'y') +
                ' · ' +
                t('ui.length') +
                ' ' +
                (attr(node, 'len') || '—')
              : '→ ' + attr(node, 'addr')),
        )
      status.textContent = t('fast.count', {
        n: count.value,
        s: rows.length - count.valueAsNumber,
        e: (rows.length - count.valueAsNumber) * 2,
      })
      status.className = ''
      apply.disabled = false
      apply.onclick = () => save(rows)
    } catch (e) {
      status.className = 'error'
      status.textContent = (e as Error).message
    }
  }
  grid.oninput = () => {
    changed()
    update()
  }
  update()
}

export function sheetForm(
  { host, apply, status, visible, changed }: Form,
  targets: Element[],
  label: (k: string) => string,
  locate: (n: Element) => void,
  save: (drafts: Map<Element, Element>) => void,
) {
  const keys = columns[targets[0].tagName],
    doc = targets[0].ownerDocument
  const drafts = new Map<Element, Element>()
  const read = (n: Element, k: string) => attr(drafts.get(n) ?? n, k) ?? ''
  el('p', host, t('sheet.guide'))
  const tools = el('div', host)
  tools.className = 'objActions'
  const filter = el('input', tools)
  filter.type = 'search'
  filter.placeholder = t('sheet.filter')
  describe(filter, filter.placeholder)
  let current: Element | undefined,
    col = 0,
    sort = '',
    order = 1,
    rows = targets
  const fill = button(tools, t('sheet.fill'), () => {
    const at = current ? rows.indexOf(current) : -1
    if (at < 0) return
    const value = read(rows[at], keys[col])
    if (!/\d/.test(value)) {
      status.textContent = t('sheet.invalid')
      return
    }
    try {
      const values = rows.slice(at + 1).map((_, i) => [increment(value, i + 1)])
      paste(at + 1, col, values)
    } catch {
      status.textContent = t('sheet.invalid')
    }
  })
  fill.disabled = true
  button(tools, t('sheet.copy'), async () => {
    try {
      await navigator.clipboard.writeText(
        rows.map((n) => keys.map((k) => read(n, k)).join('\t')).join('\n'),
      )
      status.textContent = t('sheet.copied')
    } catch {
      status.textContent = t('sheet.copyFail')
    }
  })
  const wrap = el('div', host)
  wrap.className = 'gridScroll'
  const table = el('table', wrap)
  table.id = 'objectSheet'
  const head = el('tr', el('thead', table))
  const body = el('tbody', table)
  for (const key of ['id', ...keys]) {
    button(el('th', head), key === 'id' ? 'ID' : label(key), () => {
      order = sort === key ? -order : 1
      sort = key
      render()
    })
  }
  function set(node: Element, key: string, value: string) {
    if (read(node, key) === value) return
    const draft = drafts.get(node) ?? (node.cloneNode(true) as Element)
    if (!value && node.getAttribute(key) === '') draft.setAttribute(key, '')
    else setValue(draft, key, value)
    if (draft.isEqualNode(node)) drafts.delete(node)
    else drafts.set(node, draft)
    changed()
  }
  function update() {
    const hidden = [...drafts.keys()].some((n) => !rows.includes(n))
    apply.disabled = !drafts.size || hidden
    status.className = hidden ? 'error' : ''
    status.textContent = hidden ? t('sheet.hidden') : t('sheet.changed') + ' · ' + drafts.size
  }
  function paste(y: number, x: number, data: string[][]) {
    if (y + data.length > rows.length || data.some((row) => row.length + x > keys.length)) {
      status.textContent = t('sheet.invalid')
      return
    }
    const list = rows.slice()
    data.forEach((line, i) => line.forEach((value, j) => set(list[y + i], keys[x + j], value)))
    render()
  }
  function render() {
    rows = targets.filter((n) =>
      ['id', ...keys].some((k) => read(n, k).toLowerCase().includes(filter.value.toLowerCase())),
    )
    if (sort)
      rows.sort(
        (a, b) => order * read(a, sort).localeCompare(read(b, sort), undefined, { numeric: true }),
      )
    body.replaceChildren()
    fill.disabled = true
    current = undefined
    rows.forEach((n, y) => {
      const tr = el('tr', body)
      const show = button(el('th', tr), n.id, () => locate(n))
      show.title = t('sheet.focus')
      show.disabled = !visible.includes(n)
      keys.forEach((key, x) => {
        const cell = el('input', el('td', tr))
        cell.value = read(n, key)
        cell.dataset.key = key
        describe(cell, n.id + ' · ' + label(key))
        const mark = () => cell.classList.toggle('edited', cell.value !== (attr(n, key) ?? ''))
        mark()
        cell.onfocus = () => {
          current = n
          col = x
          fill.disabled = y === rows.length - 1
        }
        cell.oninput = () => {
          set(n, key, cell.value)
          mark()
          update()
        }
        cell.onpaste = (e) => {
          const text = e.clipboardData?.getData('text/plain')
          if (!text || !/[\t\n\r]/.test(text)) return
          e.preventDefault()
          paste(
            y,
            x,
            text
              .replace(/\r\n?/g, '\n')
              .replace(/\n$/, '')
              .split('\n')
              .map((line) => line.split('\t')),
          )
        }
        cell.onkeydown = (e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            body.rows[y + (e.shiftKey ? -1 : 1)]?.cells[x + 1].querySelector('input')?.focus()
          }
        }
      })
    })
    update()
  }
  filter.oninput = render
  apply.onclick = () => {
    try {
      checkTable(doc, drafts, visible)
    } catch (e) {
      status.className = 'error'
      status.textContent = (e as Error).message
      return
    }
    save(drafts)
  }
  render()
}
