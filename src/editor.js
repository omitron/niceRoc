import { layoutFields } from './core/library'
import { objectCatalog, setVariant, objectIssues, buildingSize, isLevelCrossing } from './core/objects'
import { objectFields, updateChild, childError } from './ui/objects'
import { namesPanel } from './ui/naming'
import { tags as namingTags, nextName, reserveMetadata } from './core/naming'
import {isRoundTable,proposedEdges,tableEdges} from './core/turntable'
import { reviewXML } from './rocrail/review'
import { commands, rememberTool } from './ui/commands'
import { workspace } from './ui/workspace'
import { projectIssues, freshNode } from './core/workspace'
import { references, describeNode } from './core/removal'
import { reviewRemoval } from './ui/removal'
import { setupStatistics } from './ui/analytics'
import { checkDesign } from './core/design'
import { describeFields, setupFieldHelp } from './ui/help'
import { blockFields } from './ui/blockSettings'
import { configureNode } from './core/blockSettings'
import { monitor } from './ui/monitor'
import { routePanel, pickBlock } from './ui/routes'
import { projectChecks } from './core/checks'
import { editSections } from './ui/sections'
import { setupDocking } from './ui/docking'
import { createLibrary } from './ui/library'
import { configureYard } from './ui/yard'
import { configureBlock } from './ui/block'
import { showInventory } from './ui/inventory'
import { emptyInventory, inventory, projectFile, readProject } from './core/project'
import {
  angle,
  attr,
  clockwise,
  dirs,
  overlap,
  rect,
  size,
  diagonalRun,
  pieceFor,
  trackRun,
  xy,
} from './core/geometry'
import {
  turnoutPlacement,
  adjacentTurnout,
  turnoutLegs,
  diagonalScore,
  fitDiagonal,
  trackEnds,
  editable,
  incoming,
  ports,
  railNetwork,
  railStatus,
  stepFrom,
  vectors,
} from './core/network'
import { delta, applyDelta } from './core/history'
import { parse, equalXML, serializeChecked, formatPlanXML } from './rocrail/xml'
import { levelArchive } from './rocrail/archive'
import { renderSymbol, trackPath } from './ui/symbols'
import { t as msg, language, setLanguage, localizedLabel } from './i18n'

const $ = (id) => document.getElementById(id),
  map = $('map')

let inspectRails = false
function symbol(e) {
  return renderSymbol(e, selected.includes(e), items)
}
function checkedXML(source = doc) {
  return serializeChecked(source)
}
const xml = () => new XMLSerializer().serializeToString(doc)
function newPlanXML() {
  return '<plan title="niceRoc"><zlevel title="' + msg('ui.level.0') + '" z="0"/></plan>'
}
const empty = newPlanXML()
let doc,
  items = [],
  selected = [],
  tool = 'select',
  rotation = 0,
  manualCurve = false,
  z = 0,
  scale = 44,
  ox = 0,
  oy = 0
let past = [],
  future = [],
  original = '',
  title = '',
  timer,
  gesture = null,
  space = false
let outputFile = null,
  saving = false,
  planSession = 0
let joinStart = null,
  cellMenu = null
let stage = null,
  clipboard = [],
  lastTap = null
const pointers = new Map()
function note(s) {
  $('notice').textContent = s
  clearTimeout(timer)
  timer = setTimeout(() => ($('notice').textContent = ''), 2900)
}
function objects() {
  return [...doc.documentElement.children]
    .filter((e) => e.tagName.endsWith('list'))
    .flatMap((e) => [...e.children])
    .filter(
      (e) =>
        attr(e, 'show') !== 'false' &&
        e.hasAttribute('x') &&
        e.hasAttribute('y') &&
        xy(e).every(Number.isFinite),
    )
}
let hardware = emptyInventory(),
  hardwareBaseline = JSON.stringify(hardware)
let comparedHardware,
  comparedBaseline,
  pendingHardware = false
function hardwareChanged() {
  if (comparedHardware !== hardware || comparedBaseline !== hardwareBaseline) {
    comparedHardware = hardware
    comparedBaseline = hardwareBaseline
    pendingHardware = JSON.stringify(hardware) !== hardwareBaseline
  }
  return pendingHardware
}
const views = new Map()
const draftKey = 'niceRoc.draft.1',
  viewKey = draftKey + '.view'
let remember = false,
  revision = '',
  dirty = false
function statusText(message, warning = false) {
  $('storage').textContent = message
  $('storage').className = warning ? 'warning' : ''
}
function saveView() {
  if (!remember || !revision) return
  views.set(z, [ox, oy, scale])
  try {
    localStorage.setItem(
      viewKey,
      JSON.stringify({
        revision,
        z,
        views: [...views],
        width: map.clientWidth,
        height: map.clientHeight,
      }),
    )
  } catch {
    statusText(msg('ui.view.not.saved'), true)
  }
}
window.onpagehide = saveView
function checkpoint() {
  const data = xml()
  dirty = data !== original
  if (!remember) return
  revision = Date.now().toString(36) + Math.random().toString(36).slice(2)
  try {
    // Keep the plan even when a large history exhausts the browser quota.
    let limit = Math.max(past.length, future.length)
    for (;;) {
      const draft = { hardware, hardwareBaseline, revision, title, data, dirty, z }
      if (limit && dirty && original !== null) draft.baseline = delta(data, original, '', z, false)
      if (limit) {
        draft.past = past.slice(-limit)
        draft.future = future.slice(-limit)
      }
      try {
        localStorage.setItem(draftKey, JSON.stringify(draft))
        break
      } catch (error) {
        if (!limit) throw error
        limit = Math.floor(limit / 2)
      }
    }
  } catch {
    revision = ''
    statusText(msg('ui.local.save.failed.export.xml'), true)
    return
  }
  statusText(msg('ui.saved.locally'))
  saveView()
}
function restore() {
  let draft
  try {
    draft = JSON.parse(localStorage.getItem(draftKey))
    if (!draft) return false
    if (typeof draft.data !== 'string' || typeof draft.title !== 'string' || !draft.revision)
      throw Error()
    load(draft.data, draft.title, draft.hardware)
    hardwareBaseline = draft.hardwareBaseline ?? JSON.stringify(hardware)
  } catch {
    statusText(msg('ui.local.plan.unavailable'), true)
    return false
  }
  remember = true
  revision = draft.revision
  dirty = !!draft.dirty
  if (dirty) original = null
  if (Array.isArray(draft.past) && Array.isArray(draft.future) && xml() === draft.data) {
    past = draft.past
    future = draft.future
    if (dirty && draft.baseline) {
      original = applyDelta(draft.data, draft.baseline)
    }
  }
  z = draft.z
  try {
    const v = JSON.parse(localStorage.getItem(viewKey))
    if (v?.revision === revision) {
      z = v.z
      if (v.width === map.clientWidth && v.height === map.clientHeight) {
        for (const [i, p] of v.views)
          if (Array.isArray(p) && p.length === 3 && p.every(Number.isFinite) && p[2] >= 3 && p[2] <= 180)
            views.set(i, p)
      }
    }
  } catch {} // A damaged view must never prevent XML recovery.
  refresh()
  if (views.has(z)) {
    ;[ox, oy, scale] = views.get(z)
    render()
  } else fit()
  $('levels')
    .querySelector?.('[aria-pressed=true]')
    ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  statusText(msg('ui.restored.locally'))
  return true
}
function openPlan(data, label) {
  load(data, label)
  remember = true
  checkpoint()
}
function switchLevel(next) {
  if (z === next) return
  const macro = stage?.macro
  views.set(z, [ox, oy, scale])
  closeCell()
  joinStart = null
  stage = null
  cancel()
  selected = []
  z = next
  refresh()
  if (macro) showHint(tool)
  if (views.has(z)) {
    ;[ox, oy, scale] = views.get(z)
    render()
  } else fit()
  saveView()
}
// z identifies a layer. tabidx only controls presentation.
function levelHeaders() {
  const rows = [...doc.querySelectorAll('plan > zlevel')]
  const indices = rows.map((e) => (e.hasAttribute('tabidx') ? +attr(e, 'tabidx') : -1))
  if (indices.every((i) => Number.isSafeInteger(i) && i >= 0) && new Set(indices).size === rows.length)
    rows.sort((a, b) => +attr(a, 'tabidx') - attr(b, 'tabidx'))
  return rows
}
function levelObjects(source = doc) {
  return [...source.documentElement.children]
    .filter((e) => e.tagName.endsWith('list'))
    .flatMap((e) => [...e.children])
    .filter((e) => e.hasAttribute('z') || (e.hasAttribute('x') && e.hasAttribute('y')))
}
// RocView's level import treats list entries as drawing items. Keep global
// lists (especially variables and locomotives) out of this geometry copy.
function rocViewFile({ id }) {
  const plan = parse('<plan/>'),
    lists = new Map(),
    used = new Set([...doc.querySelectorAll('[id]')].map((e) => attr(e, 'id')))
  const suffix = Date.now().toString(36)
  for (const e of objects()) {
    if (+attr(e, 'z') !== id || !editable(e)) continue
    const tag = e.tagName
    if (!lists.has(tag)) {
      const list = plan.createElement(tag + 'list')
      plan.documentElement.appendChild(list)
      lists.set(tag, list)
    }
    const node = plan.importNode(layoutCopy(e), true)
    const base = 'NR_' + (attr(e, 'id') || tag) + '_' + suffix
    let key = base,
      i = 1
    while (used.has(key)) key = base + '_' + i++
    used.add(key)
    node.setAttribute('id', key)
    node.setAttribute('z', 0)
    lists.get(tag).appendChild(node)
  }
  if (!lists.size) throw Error(msg('ui.no.supported.visible.elements.on.level') + id)
  return { filename: 'RocView-Import-Z' + id + '-' + suffix + '.xml', data: formatPlanXML(checkedXML(plan)) }
}
// A standalone test plan has a single visible page at the default Z position.
// Work on a copy: the editor, full export and save target remain multi-level.
function singleLevelFile({ id, name }) {
  name = name.trim()
  if (!name) throw Error(msg('ui.enter.a.level.name'))
  const copy = doc.cloneNode(true),
    root = copy.documentElement
  const headers = [...copy.querySelectorAll('plan > zlevel')]
  const header = headers.find((e) => +attr(e, 'z') === id) || copy.createElement('zlevel')
  for (const el of headers) if (el !== header) el.remove()
  if (!header.parentNode) root.insertBefore(header, root.firstChild)
  for (const [key, value] of Object.entries({ title: name, z: 0, tabidx: 0, active: true, show: true }))
    header.setAttribute(key, value)

  const entries = (tag) => [...copy.querySelectorAll('plan > ' + tag + 'list > ' + tag)]
  const ids = (nodes) => new Set(nodes.map((e) => attr(e, 'id')).filter(Boolean))
  const allBlocks = ids([...entries('bk'), ...entries('sb')]),
    allSwitches = ids(entries('sw')),
    allRoutes = ids(entries('st'))
  const sensorRefs = () => {
    const refs = ids([...copy.querySelectorAll('plan > bklist > bk > fbevent')])
    for (const e of copy.querySelectorAll('bklist > bk,sblist > sb,sb > section,tt > track')) {
      for (const key of ['fbenterid', 'fbid', 'fbidocc', 'posfb', 'fbplusid', 'fbminid'])
        if (attr(e, key)) refs.add(attr(e, key))
    }
    return refs
  }
  const allSensors = sensorRefs()
  const placed = new Set(levelObjects(copy))
  for (const e of placed) {
    // Hidden routes are assigned by their endpoints, even when x=y=0.
    if (e.tagName === 'fb' && attr(e, 'show') === 'false' && allSensors.has(e.id)) {
      if (e.hasAttribute('z')) e.setAttribute('z', 0)
      continue
    }
    if (e.tagName === 'st' && attr(e, 'show') === 'false' && !e.hasAttribute('z')) continue
    if (+attr(e, 'z') !== id) e.remove()
    else e.setAttribute('z', 0)
  }
  const blocks = ids([...entries('bk'), ...entries('sb')]),
    switches = ids(entries('sw')),
    needed = sensorRefs()
  const outside = (key) => allBlocks.has(key) && !blocks.has(key)
  for (const e of entries('fb')) {
    if (needed.has(e.id) || (placed.has(e) && attr(e, 'show') !== 'false')) continue
    if (allSensors.has(attr(e, 'id')) || outside(attr(e, 'blockid'))) e.remove()
  }
  for (const route of entries('st')) {
    if (
      outside(attr(route, 'bka')) ||
      outside(attr(route, 'bkb')) ||
      [...route.querySelectorAll('swcmd')].some(
        (cmd) => allSwitches.has(attr(cmd, 'id')) && !switches.has(attr(cmd, 'id')),
      )
    )
      route.remove()
  }
  const routes = ids(entries('st'))
  for (const e of copy.querySelectorAll('[routeids]')) {
    const kept = attr(e, 'routeids')
      .split(',')
      .filter((key) => !allRoutes.has(key.trim()) || routes.has(key.trim()))
    if (kept.length) e.setAttribute('routeids', kept.join(','))
    else e.removeAttribute('routeids')
  }
  const idsOfSensors = ids(entries('fb'))
  const missing = [...needed].filter((key) => !idsOfSensors.has(key))
  if (missing.length)
    throw Error('Z ' + id + msg('ui.missing.sensor.on.this.level') + missing.slice(0, 4).join(', '))
  const filename = 'Z' + id + '-' + name.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 60) + '.xml'
  return { filename, data: formatPlanXML(checkedXML(copy)) }
}

function manageLevels(create = false) {
  if (stage || gesture || saving) return note(msg('ui.finish.editing.first'))
  closeCell()
  render()
  const dialog = $('levelDialog'),
    headers = levelHeaders(),
    all = levelObjects().filter(
      (e) => !(e.tagName === 'st' && attr(e, 'show') === 'false' && !e.hasAttribute('z')),
    ),
    visible = new Set(objects())
  const rows = [...$('levels').children].map((button) => {
    const id = +button.value,
      header = headers.find((e) => +attr(e, 'z') === id)
    const elements = all.filter((e) => +attr(e, 'z') === id)
    return {
      id,
      header,
      name: button.textContent,
      count: elements.filter((e) => visible.has(e)).length,
      total: elements.length,
    }
  })
  const pending = []
  const ids = headers.map((e) => +attr(e, 'z'))
  const invalid =
    [...ids, ...rows.map((row) => row.id)].some((i) => !Number.isSafeInteger(i) || i < 0) ||
    new Set(ids).size !== ids.length
  const needsOrder = headers.some((e, i) => !e.hasAttribute('tabidx') || +attr(e, 'tabidx') !== i)
  const used = new Set([...ids, ...all.map((e) => +attr(e, 'z'))])
  const current = rows.find((row) => row.id === z)
  const hidden = (row) => row.header && attr(row.header, 'show') === 'false'
  let start = hidden(current) ? rows.find((row) => !hidden(row)) : current
  const nextID = () =>
    Array.from({ length: 10 }, (_, i) => i).find((i) => !used.has(i) && !rows.some((r) => r.id === i))
  $('splitStatus').textContent = ''
  function exportSeparate(row, forImport = false) {
    validate()
    $('splitStatus').textContent = ''
    try {
      if (!preflight()) return
      if (row) {
        const file = forImport ? rocViewFile(row) : singleLevelFile(row)
        downloadXML(file.data, file.filename)
        $('splitStatus').textContent = msg('ui.download.started') + file.filename
      } else {
        downloadXML(levelArchive(rows.map(singleLevelFile)), 'niceRoc-Ebenen.zip')
        $('splitStatus').textContent =
          msg('ui.download.started') + rows.length + msg('ui.individual.plans')
      }
    } catch (e) {
      $('levelError').textContent = e.message
    }
  }
  $('zipLevels').onclick = () => exportSeparate()
  function validate() {
    const error = invalid
      ? msg('ui.invalid.or.duplicate.level.id.in')
      : !start
        ? msg('ui.no.visible.starting.level')
        : rows.some((row) => !row.name.trim())
          ? msg('ui.name.every.level')
          : ''
    $('levelError').textContent = error
    $('zipLevels').disabled = pending.length > 0 || invalid || rows.some((row) => !row.name.trim())
    $('applyLevels').disabled = !!error
    $('exportLevels').disabled = !!error || pending.length > 0
    $('applyLevels').classList.toggle('active', pending.length > 0)
  }
  function draw() {
    const list = $('levelList'),
      scroll = list.scrollTop
    list.replaceChildren()
    rows.forEach((row, i) => {
      const line = document.createElement('div')
      line.className = 'levelRow'
      const label = document.createElement('label'),
        name = document.createElement('input')
      name.dataset.help = 'levelName'
      label.textContent =
        'Z ' +
        row.id +
        ' · ' +
        row.count +
        msg('ui.visible') +
        (row.total > row.count ? ' · ' + (row.total - row.count) + msg('ui.more') : '') +
        (hidden(row) ? msg('hiddenLevel') : '')
      name.value = row.name
      name.setAttribute('aria-label', msg('ui.level.name') + row.id)
      name.oninput = () => {
        row.name = name.value
        validate()
      }
      label.appendChild(name)
      line.appendChild(label)
      function action(text, hint, disabled, fn) {
        const button = document.createElement('button')
        button.textContent = text
        button.title = hint
        button.disabled = disabled
        button.setAttribute('aria-label', hint + ' · Z ' + row.id)
        if (fn)
          button.onclick = () => {
            fn()
            draw()
          }
        line.appendChild(button)
        return button
      }
      const first = action('Start', msg('ui.show.on.open'), hidden(row), () => {
        start = row
      })
      first.setAttribute('aria-pressed', row === start)
      first.classList.toggle('active', row === start)
      function move(to) {
        rows.splice(i, 1)
        rows.splice(to, 0, row)
      }
      action('↑', msg('ui.move.up'), !i, () => move(i - 1))
      action('↓', msg('ui.move.down'), i === rows.length - 1, () => move(i + 1))
      const drop = action(
        '×',
        msg('markLevel'),
        invalid ||
          rows.length === 1 ||
          !!row.header?.childElementCount ||
          !rows.some((other) => other !== row && !hidden(other)),
        () => {
          if (!row.fresh) pending.push({ row, i, start })
          rows.splice(i, 1)
          if (start === row) start = rows.find((r) => !hidden(r))
        },
      )
      drop.className = 'deleteLevel'
      const geometry = action(
        msg('ui.rocview.import'),
        msg('ui.copy.only.visible.symbols.for.rocview'),
        invalid || !row.count,
      )
      geometry.className = 'importLevel'
      geometry.onclick = () => exportSeparate(row, true)
      const single = action('XML', msg('ui.individual.working.plan'), invalid)
      single.onclick = () => exportSeparate(row)
      list.appendChild(line)
    })
    describeFields(list)
    list.scrollTop = scroll
    $('pendingLevels').hidden = !pending.length
    $('pendingLevels').querySelector('span').textContent =
      msg('markedLevels') + ' ' + pending.map(({ row }) => 'Z ' + row.id + ' · ' + row.name).join(', ')
    $('applyLevels').textContent = msg(pending.length ? 'reviewLevels' : 'action.apply')
    $('addLevel').disabled = invalid || nextID() === undefined
    $('addLevel').title = $('addLevel').disabled
      ? msg('ui.level.ids.0.to.9.are')
      : msg('ui.create.a.level')
    $('levelSummary').textContent =
      rows.length +
      msg('ui.levels') +
      rows.reduce((n, r) => n + r.count, 0) +
      msg('ui.visible.elements') +
      (needsOrder ? msg('ui.applying.will.reset.the.tab.order') : '')
    validate()
  }
  $('undoLevelRemoval').onclick = () => {
    while (pending.length) {
      const entry = pending.pop()
      rows.splice(entry.i, 0, entry.row)
      if (entry.start === entry.row) start = entry.row
    }
    draw()
  }
  $('addLevel').onclick = () => {
    const id = nextID()
    if (id === undefined) return
    const row = { id, name: msg('ui.level') + id, total: 0, count: 0, fresh: true }
    rows.push(row)
    start = row
    draw()
    $('levelList').lastElementChild.querySelector('input').select()
  }
  function apply(download) {
    if (!pending.length) return finish(download)
    const removed = pending.map((entry) => entry.row)
    const targets = all.filter((e) => removed.some((row) => row.id === +attr(e, 'z')))
    reviewRemoval(doc, targets, hardware, removed, beforeDelete, (remove) => finish(download, remove))
  }
  function finish(download, remove) {
    dialog.close()
    const root = doc.documentElement
    change(
      () => {
        if (remove) {
          hardware = remove()
          for (const { row } of pending) views.delete(row.id)
          joinStart = null
        }
        // Reuse header positions so comments and foreign nodes stay in place.
        const slots = [...root.children].filter((e) => e.tagName === 'zlevel')
        const nodes = rows.map((row, i) => {
          const node = row.header?.cloneNode(true) || doc.createElement('zlevel')
          node.setAttribute('title', row.name.trim())
          node.setAttribute('z', row.id)
          node.setAttribute('tabidx', i)
          node.setAttribute('active', row === start)
          return node
        })
        slots.forEach((slot, i) => (nodes[i] ? slot.replaceWith(nodes[i]) : slot.remove()))
        for (const node of nodes.slice(slots.length)) root.appendChild(node)
      },
      msg(remove ? 'removeLevels' : 'ui.edit.levels'),
      start.id,
    )
    if (z !== start.id) switchLevel(start.id)
    else if (!rows.includes(current)) {
      selected = []
      joinStart = null
      fit()
    }
    $('levels')
      .querySelector('[aria-pressed=true]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    saveView()
    if (download) saveFile(false, true)
  }
  $('applyLevels').onclick = () => apply(false)
  $('exportLevels').onclick = () => apply(true)
  draw()
  dialog.showModal()
  if (create) {
    if (!invalid && $('addLevel').disabled) $('levelError').textContent = msg('ui.level.ids.0.to.9.are')
    else $('addLevel').click()
  }
}
$('newLevel').onclick = () => manageLevels(true)
$('cancelLevels').onclick = () => $('levelDialog').close()
$('manageLevels').onclick = () => manageLevels()
function refresh() {
  const all = objects(),
    levels = new Map(),
    headers = levelHeaders()
  for (const e of [...headers, ...all]) {
    const i = +attr(e, 'z')
    if (Number.isFinite(i) && !levels.has(i))
      levels.set(i, (e.tagName === 'zlevel' && attr(e, 'title')) || msg('ui.level') + i)
  }
  if (!levels.size) levels.set(0, msg('ui.level.0'))
  if (!levels.has(z)) {
    const active = headers.find(
      (e) => attr(e, 'active') === 'true' && attr(e, 'show') !== 'false' && levels.has(+attr(e, 'z')),
    )
    z = active ? +attr(active, 'z') : levels.keys().next().value
  }
  const bar = $('levels')
  if (
    bar.children.length !== levels.size ||
    [...levels].some(
      ([i, name], j) => bar.children[j].value !== String(i) || bar.children[j].textContent !== name,
    )
  ) {
    bar.scrollLeft = 0
    bar.replaceChildren(
      ...[...levels].map(([i, name]) => {
        const button = document.createElement('button')
        button.textContent = name
        button.value = String(i)
        button.title = msg('ui.level') + i
        button.onclick = () => switchLevel(i)
        return button
      }),
    )
  }
  for (const button of bar.children) button.setAttribute('aria-pressed', String(+button.value === z))
  items = all.filter((e) => +attr(e, 'z') === z)
  selected = selected.filter((e) => items.includes(e))
  refreshWork()
  render()
}
function load(s, label, metadata = emptyInventory(), level = NaN) {
  const next = inventory(metadata)
  doc = parse(s)
  hardware = next
  hardwareBaseline = JSON.stringify(next)
  outputFile = null
  planSession++
  stage = null
  clipboard = []
  remember = false
  revision = ''
  dirty = false
  views.clear()
  z = level
  past = []
  future = []
  original = xml()
  title = label
  selected = []
  gesture = null
  pointers.clear()
  refresh()
  choose('select')
  fit()
}
function add(parent, k, props) {
  const e = doc.createElement(k)
  for (const [a, v] of Object.entries(props)) e.setAttribute(a, v)
  parent.appendChild(e)
  return e
}
function toolPiece(type) {
  return replacements.find(([tag, variant]) => (variant || tag) === type)
}
function drawingNode(type, x, y, r) {
  const [tag, variant] = toolPiece(type),
    node = doc.createElement(tag)
  setPosition(node, x, y)
  node.setAttribute('z', z)
  node.setAttribute('ori', dirs[r])
  setVariant(node, variant)
  if (tag === 'tx') {
    node.setAttribute('text', 'Text')
    node.setAttribute('cx', 1)
    node.setAttribute('cy', 1)
  }
  return node
}
function place(type, x, y, r = 0, id) {
  const node = drawingNode(type, x, y, r),
    k = node.tagName
  const list = doc.querySelector('plan > ' + k + 'list') || add(doc.documentElement, k + 'list', {})
  node.setAttribute(
    'id',
    id ||
      freshID(
        k,
        hardware.naming?.enabled
          ? new Set([...doc.querySelectorAll('[id]')].map((e) => e.id))
          : new Set(),
      ),
  )
  return list.appendChild(node)
}
function demo() {
  doc = parse(empty)
  z = 0
  for (let i = 0; i < 6; i++) {
    const y = i + 1
    for (let x = 2 + i; x <= 15 + i; x++) {
      if (x === 2 + i && i < 5) place('right', x, y, 0, 'W' + (i + 1))
      else if (x === 15 + i && i > 0) place('right', x, y, 2, 'W' + (6 + i))
      else if (x === 9) place('bk', x, y, 0, 'SB1-0' + (i + 1))
      else if (x === 8 || x === 13) place('fb', x, y, 0, 'RM' + i + (x === 8 ? 'A' : 'B'))
      else if (x < 9 || x > 12) place('straight', x, y)
    }
    if (i) place('curve', 1 + i, y, 2)
    if (i < 5) place('curve', 16 + i, y)
  }
  for (let x of [0, 1, 21, 22]) place('straight', x, x < 2 ? 1 : 6)
  load(xml(), msg('ui.hidden.yard.example'))
}
function valid(boxes, skip = []) {
  const occupied = items.filter((e) => !skip.includes(e)).map((e) => rect(e))
  return boxes.every(
    (b, i) =>
      b[0] >= 0 &&
      b[1] >= 0 &&
      !occupied.some((o) => overlap(o, b)) &&
      !boxes.slice(0, i).some((o) => overlap(o, b)),
  )
}
function change(fn, label = msg('ui.edit'), nextLevel = z) {
  const before = xml(),
    previous = hardware
  fn()
  const after = xml()
  if (after !== before || hardware !== previous) {
    const step = delta(after, before, label, z, dirty)
    if (hardware !== previous) step.hardware = previous
    if (nextLevel !== z) step.reverseLevel = nextLevel
    past.push(step)
    future = []
    checkpoint()
  }
  refresh()
}
function historyStep(from, to, count = 1) {
  if (!from.length || stage || gesture || count < 1 || count > from.length) return
  let current = xml(),
    nextDirty = dirty,
    level = z
  let nextHardware = hardware
  const reverse = []
  for (const step of from.slice(-count).reverse()) {
    const { label } = step
    const target = applyDelta(current, step)
    level = step.level
    const inverse = delta(target, current, label, step.reverseLevel ?? level, nextDirty)
    if (step.hardware) {
      inverse.hardware = nextHardware
      nextHardware = step.hardware
    }
    if (step.reverseLevel !== undefined) inverse.reverseLevel = level
    reverse.push(inverse)
    current = target
    nextDirty = step.wasDirty
  }
  let restored
  try {
    restored = parse(current)
  } catch {
    return note(msg('ui.history.unreadable.plan.unchanged'))
  }
  from.length -= count
  to.push(...reverse)
  hardware = nextHardware
  doc = restored
  closeCell()
  joinStart = null
  selected = []
  if (!nextDirty && original === null) original = current
  if (z !== level) switchLevel(level)
  else refresh()
  checkpoint()
  render()
}
function historyControls() {
  $('history').disabled = !!stage || !(past.length + future.length)
  $('history').textContent = msg('history') + ' · ' + past.length
  $('undo').title = msg('ui.undo.z') + localizedLabel(past.at(-1)?.label || '')
  $('redo').title = msg('ui.redo.z') + localizedLabel(future.at(-1)?.label || '')
}
$('history').onclick = () => {
  const steps = [...past, ...future.slice().reverse()]
  const rows = Array.from({ length: steps.length + 1 }, (_, i) => {
    const button = document.createElement('button'),
      step = steps[i - 1]
    button.textContent =
      (i === past.length ? '✓ ' : '') +
      i +
      ' · ' +
      (step ? localizedLabel(step.label) + msg('history.level') + step.level : msg('ui.oldest.version'))
    button.disabled = i === past.length
    button.onclick = () => {
      $('timeline').close()
      if (i < past.length) historyStep(past, future, past.length - i)
      else historyStep(future, past, i - past.length)
    }
    return button
  })
  $('steps').replaceChildren(...rows.reverse())
  $('timeline').showModal()
  $('steps').querySelector(':disabled').scrollIntoView({ block: 'center' })
}
function choose(t) {
  closeCell()
  joinStart = null
  lastTap = null
  stage = null
  tool = t
  rotation = 0
  manualCurve = false
  selected = []
  gesture = null
  for (const b of document.querySelectorAll('[data-tool]'))
    b.classList.toggle('active', b.dataset.tool === t)
  showHint(t)
  render()
}
function showHint(t) {
  $('hint').textContent =
    {
      connect: msg('ui.tap.a.gap.or.choose.two'),
      select: msg('ui.tap.an.empty.cell.to.insert'),
      pan: msg('ui.drag.to.pan.pinch.to.zoom'),
      left: msg('turnoutHint'),
      right: msg('turnoutHint'),
      diagonal: msg('diagonalHint'),
      curve: msg('curveHint'),
      straight: msg('ui.drag.for.a.straight.or.l'),
    }[t] || toolPiece(t)[2] + msg('ui.tap.to.place.or.replace.rotate')
  render()
}
function bounds(nodes) {
  const boxes = nodes.map((e) => rect(e))
  const x = Math.min(...boxes.map((b) => b[0])),
    y = Math.min(...boxes.map((b) => b[1]))
  return [
    x,
    y,
    Math.max(...boxes.map((b) => b[0] + b[2])) - x,
    Math.max(...boxes.map((b) => b[1] + b[3])) - y,
  ]
}
function setPosition(e, x, y) {
  e.setAttribute('x', x)
  e.setAttribute('y', y)
}
function translate(nodes, dx, dy) {
  for (const e of nodes) {
    const [x, y] = xy(e)
    setPosition(e, x + dx, y + dy)
  }
}
function transformGroup(nodes, op) {
  const [a, b, W, H] = bounds(nodes)
  // Round a half-cell pivot consistently in both directions so four turns close.
  const shift = nodes.length === 1 ? 0 : Math.trunc((W - H) / 2)
  for (const e of nodes) {
    const [x, y, w, h] = rect(e, -a, -b),
      r = angle(e),
      t = attr(e, 'type')
    if (op === 'rotate') {
      setPosition(e, a + shift + H - y - h, b - shift + x)
      // Blocks draw their plus side at left/top for west/north. Rotate
      // that endpoint with its sensors, even when the symbol reads vertically.
      e.setAttribute('ori', dirs[['bk', 'sb'].includes(e.tagName) ? (r + 1) % 4 : clockwise(r)])
      if (e.tagName === 'tx') {
        e.setAttribute('cx', h)
        e.setAttribute('cy', w)
      }
      continue
    }
    const horizontal = op === 'flipX'
    setPosition(e, a + (horizontal ? W - x - w : x), b + (horizontal ? y : H - y - h))
    let base = 2
    if (e.tagName === 'tk' && t === 'curve') base = 1
    if (e.tagName === 'sw' && ['left', 'right'].includes(t)) {
      base = 0
      e.setAttribute('type', t === 'left' ? 'right' : 'left')
    }
    if (e.tagName === 'sw' && ['dcrossing', 'crossing'].includes(t)) {
      e.setAttribute('dir', attr(e, 'dir') !== 'true')
    }
    if (e.tagName !== 'tx') e.setAttribute('ori', dirs[(base + (horizontal ? 4 : 6) - r) % 4])
  }
}
function allowedGroup() {
  return selected.length > 0 && selected.every(editable)
}
// A single click can change a piece in place. Dragged objects keep their own IDs.
function checkDrop(action, boxes, skip, allow, keepTag = null) {
  action.target = null
  action.inPlace = false
  action.bad = !valid(boxes, skip)
  if (!action.bad || !allow || boxes.length !== 1) return
  const [box] = boxes
  const hits = items.filter((e) => !skip.includes(e) && overlap(rect(e), box))
  if (hits.length !== 1) return
  const [target] = hits,
    [x, y, w, h] = rect(target)
  if (!editable(target) || x !== box[0] || y !== box[1] || w > box[2] || h > box[3] || x < 0 || y < 0)
    return
  if (target.tagName === keepTag) {
    action.target = target
    action.inPlace = true
    action.bad = false
    return
  }
  if (action.checked !== target) {
    action.checked = target
    action.locked = referenced([target]).length > 0
  }
  if (action.locked) {
    if (action.kind === 'draw') action.reason = msg('ui.linked.id.cannot.change.element.class')
    return
  }
  action.target = target
  action.bad = false
}
function checkStage() {
  if (stage.context) {
    const [x, y] = xy(stage.nodes[0]),
      [a, b] = xy(selected[0])
    routeMove(stage, x - a, y - b)
    stage.nodes = stage.route.nodes
  } else
    checkDrop(
      stage,
      stage.nodes.map((e) => rect(e)),
      stage.copy ? [] : selected,
      stage.dropped && !stage.offset,
    )
  render()
}
function transform(op) {
  if (stage?.context) return
  if (!stage) {
    if (!allowedGroup()) return
    stage = { nodes: selected.map((e) => e.cloneNode(true)), copy: false }
  }
  if (!stage.macro) stage.label = op === 'rotate' ? msg('ui.rotate') : msg('ui.mirror')
  transformGroup(stage.nodes, op)
  checkStage()
}
function turn() {
  if (tool !== 'select') {
    rotation = clockwise(rotation)
    manualCurve = true
    render()
    return
  }
  transform('rotate')
}
function referenced(nodes) {
  const { assigned, sections, dimensions, links } = references(doc, nodes, hardware)
  return [...new Set([...assigned, ...sections, ...dimensions, ...links].map((row) => row.id))]
}
function beforeDelete() {
  const data = xml()
  if (!rememberCopy(data, title, msg('beforeDelete'))) return false
  try {
    return snapshots().some(
      (s) =>
        s.automatic &&
        s.data === data &&
        s.z === z &&
        s.title === title &&
        JSON.stringify(s.hardware) === JSON.stringify(hardware),
    )
  } catch {
    return false
  }
}
$('deleteCancel').onclick = () => $('deleteDialog').close()
// Only carry drawing attributes to a copy. No decoder configuration or actions.
function layoutCopy(e) {
  const copy = doc.createElement(e.tagName)
  for (const key of layoutFields) {
    if (e.hasAttribute(key)) copy.setAttribute(key, attr(e, key))
  }
  return copy
}
function copyGroup(duplicate = false) {
  if (!allowedGroup() || stage) return
  const refs = referenced(selected)
  if (
    (refs.length ||
      selected.some((e) => e.tagName !== 'tk' || attr(e, 'blockid') || attr(e, 'routeids'))) &&
    !confirm(
      msg('ui.copy.only.geometry.with.new.ids') +
        (refs.length ? msg('ui.references.to') + refs.slice(0, 5).join(', ') + '.' : ''),
    )
  )
    return
  clipboard = selected.map(layoutCopy)
  if (duplicate) pasteGroup(true)
  else {
    render()
    note(msg('ui.copied.choose.the.destination.level.and'))
  }
}
function pasteGroup(duplicate = false, group = clipboard) {
  if (!group.length || stage) return
  choose('select')
  const nodes = group.map(layoutCopy),
    [x, y, w, h] = bounds(nodes)
  const [cx, cy] = cell([map.clientWidth / 2, map.clientHeight / 2])
  const ids = new Set([...doc.querySelectorAll('[id]')].map((e) => attr(e, 'id')))
  for (const e of nodes) {
    if (hardware.naming?.enabled && namingTags.includes(e.tagName)) {
      e.setAttribute('id', freshID(e.tagName, ids))
      e.setAttribute('z', z)
      continue
    }
    const base = (attr(e, 'id') || e.tagName) + '_Kopie'
    let i = 1
    while (ids.has(base + i)) i++
    ids.add(base + i)
    e.setAttribute('id', base + i)
    e.setAttribute('z', z)
  }
  translate(
    nodes,
    duplicate ? 1 : Math.max(0, cx - Math.floor(w / 2)) - x,
    duplicate ? 1 : Math.max(0, cy - Math.floor(h / 2)) - y,
  )
  stage = { nodes, copy: true }
  checkStage()
}
// Inputs describe only editable fields. Rebuild previews from the original node
// so reverting a default never adds attributes to imported XML.
const elementNames = () => ({
  co: msg('outputButton'),
  dec: msg('decoderSymbol'),
  tk: msg('ui.track'),
  sw: msg('ui.turnout'),
  bk: msg('ui.block'),
  fb: msg('ui.sensor'),
  sg: msg('ui.signal'),
  tx: 'Text',
  sb: msg('stagingBlock'),
  tt: msg('turntable'),
})
function editProperties() {
  lastTap = null
  if (stage || selected.length !== 1 || !allowedGroup()) return
  const source = selected[0],
    k = source.tagName,
    fields = [],
    form = $('fields')
  const locked = referenced(selected).length > 0
  let section = form
  const list = (tag) => [...doc.querySelectorAll(tag + 'list > ' + tag)]
  const choices = (tag) => [
    ['', msg('ui.none')],
    ...list(tag)
      .map((e) => attr(e, 'id'))
      .filter(Boolean)
      .map((id) => [id, id]),
  ]
  form.replaceChildren()
  $('propertyTitle').textContent =
    (buildingSize(source)
      ? msg('building')
      : isLevelCrossing(source)
        ? msg('levelCrossing')
        : k === 'tt' && attr(source, 'traverser') === 'true'
          ? msg('traverser')
          : elementNames()[k]) +
    ' · ' +
    xy(source).join(' / ')
  function group(title) {
    section = document.createElement('details')
    section.ontoggle = () => {
      if (stage?.properties) positionControls()
    }
    const summary = document.createElement('summary')
    summary.textContent = title
    section.append(summary)
    form.append(section)
  }
  function field(
    key,
    label,
    {
      initial = attr(source, key) ?? '',
      options,
      min,
      max = 2147483647,
      optional = false,
      event,
      child,
    } = {},
  ) {
    const row = document.createElement('label'),
      input = document.createElement(options ? 'select' : 'input')
    row.textContent = label
    input.name = key
    input.dataset.help = event ? 'event' : key
    if (options) {
      if (!options.some(([value]) => value === initial))
        options = [...options, [initial, initial || msg('ui.default')]]
      for (const [value, name] of options) input.add(new Option(name, value))
    } else if (min !== undefined) {
      input.type = 'number'
      input.min = min
      input.max = max
      if (optional) input.placeholder = msg('ui.default')
      input.step = 1
      input.inputMode = 'numeric'
    }
    input.value = initial
    initial = input.value
    row.appendChild(input)
    section.appendChild(row)
    fields.push({ key, input, initial, min, max, optional, event, child })
    input.oninput = previewProperties
    return input
  }
  field('id', locked ? msg('ui.id.linked') : 'ID').readOnly = locked
  if (k !== 'tx')
    field('ori', msg('ui.direction'), {
      initial: dirs[angle(source)],
      options: dirs.map((v, i) => [
        v,
        [msg('ui.west'), msg('ui.north'), msg('ui.east'), msg('ui.south')][i],
      ]),
    })
  if (k === 'tk')
    field('type', msg('ui.type'), {
      initial: attr(source, 'type') || 'straight',
      options: [
        ['straight', msg('ui.straight')],
        ['curve', msg('ui.curve')],
        ['dir', msg('ui.direction')],
        ['buffer', msg('ui.buffer.stop')],
        ['connector', msg('ui.connector')],
        ['concurveleft', msg('leftConnector')],
        ['concurveright', msg('rightConnector')],
      ],
    })
  if (k === 'tk') {
    const number = field('tknr', msg('pairNumber'), { min: 0, optional: true })
    const updateNumber = () => {
      number.parentElement.hidden = !['connector', 'concurveleft', 'concurveright'].includes(
        type.value,
      )
    }
    const type = fields.find((row) => row.key === 'type').input
    type.addEventListener('change', updateNumber)
    updateNumber()
  }
  if (k === 'sw' || k === 'sg') {
    const options = [
      ['', '—'],
      ['true', msg('choice.true')],
      ['false', msg('choice.false')],
    ]
    field('inv', msg('invertOutput'), { options, optional: true })
    if (k === 'sw') field('inv2', msg('invertOutput') + ' 2', { options, optional: true })
  }
  if (k === 'sw' && ['left', 'right', 'threeway'].includes(attr(source, 'type')))
    field('type', msg('ui.type'), {
      options: [
        ['left', msg('ui.left')],
        ['right', msg('ui.right')],
        ['threeway', msg('ui.three.way.turnout')],
      ],
    })
  if (k === 'sg')
    field('type', msg('ui.type'), {
      options: [
        ['light', msg('ui.light.signal')],
        ['semaphore', msg('ui.semaphore')],
      ],
    })
  if (['fb', 'tk', 'sg', 'sw'].includes(k)) field('blockid', msg('ui.block'), { options: choices('bk') })
  if (['sw', 'sg', 'fb'].includes(k)) {
    field('desc', msg('ui.description'))
    field('iid', msg('interfaceId'))
    field('bus', 'Bus', { min: 0, optional: true })
    if (k === 'fb') {
      field('addr', msg('ui.address'), { min: 0 })
      field('timer', msg('offTimer'), { min: 0, max: 100, optional: true })
    } else {
      if (k === 'sg') field('aspects', msg('aspects'), { min: 2, max: 255, optional: true })
      const count = k === 'sg' ? 4 : ['threeway', 'dcrossing'].includes(attr(source, 'type')) ? 2 : 1
      for (let n = 1; n <= count; n++) {
        if (n === 2) group(msg('group.outputs'))
        field('addr' + n, msg('ui.address') + ' ' + n, { min: 0, optional: true })
        field('port' + n, 'Port ' + n, { min: 0, optional: true })
      }
    }
  }
  if (k === 'bk') {
    field('desc', msg('ui.description'))
    field('len', msg('ui.length'), { min: 0 })
    field('smallsymbol', msg('ui.symbol'), {
      initial: attr(source, 'smallsymbol') || 'false',
      options: [
        ['false', msg('ui.normal')],
        ['true', msg('ui.short')],
      ],
    })
    const dim = hardware.dimensions?.find((d) => d.id === source.id)
    group(msg('designTitle'))
    for (const key of ['clearance', 'braking'])
      field(key, msg(key), { initial: String(dim?.[key] ?? 0), min: 0 })
    const readout = document.createElement('p')
    readout.id = 'trainLimit'
    section.append(readout)
    const events = [...source.children].filter((e) => e.tagName === 'fbevent')
    group(msg('ui.sensor.assignments') + events.length)
    const options = choices('fb')
    events.forEach((e, i) => {
      const from = attr(e, 'from'),
        route = attr(e, 'byroute')
      const context = [
        attr(e, 'action'),
        from === 'all-reverse' ? '− → +' : from === 'all' ? '+ → −' : from,
        route !== 'all' && route !== from && route,
      ]
        .filter(Boolean)
        .join(' · ')
      field('event' + i, context || msg('property.sensorNumber') + (i + 1), {
        initial: attr(e, 'id') || '',
        options: options.slice(1),
        event: { i },
      })
    })
    for (const from of ['all', 'all-reverse']) {
      if (events.some((e) => attr(e, 'from') === from && !['enter', 'in'].includes(attr(e, 'action'))))
        continue
      for (const action of ['enter', 'in']) {
        if (events.some((e) => attr(e, 'from') === from && attr(e, 'action') === action)) continue
        const reverse = from === 'all-reverse'
        field(action + (reverse ? 'Reverse' : ''), (reverse ? '− → +' : ' + → −') + ' · ' + action, {
          initial: '',
          options,
          event: { action, from },
        })
      }
    }
    blockFields(group, field)
    group(msg('group.signals'))
    field('signal', msg('homeSignal'), { options: choices('sg'), optional: true })
    field('signalR', msg('homeReverse'), { options: choices('sg'), optional: true })
  }
  objectFields(source, field, group, choices)
  if(isRoundTable(source)){
    const panel=document.createElement('div')
    panel.className='tableGuide'
    const hint=document.createElement('p'), report=document.createElement('strong'),auto=document.createElement('button')
    hint.textContent=msg('tt.how')
    auto.id='attachTracks'
    auto.textContent=msg('tt.auto')
    auto.title=msg('tt.hint')
    panel.append(hint,report,auto)
    form.querySelector('input[name=bridgepos]').parentElement.after(panel)
    const ends=items.filter(e=>e!==source&&e.tagName!=='tt').flatMap(e=>ports(e))
    const update=()=>{
      const {additions,found,conflicts}=proposedEdges(stage.nodes[0],ends)
      const sides=['ui.west','ui.north','ui.east','ui.south']
      report.textContent=additions.map(a=>msg(sides[a.side])+' → '+a.nr).join(' · ') ||
        (found?msg('tt.ready'):msg('tt.none'))
      if(conflicts)report.textContent=msg('tt.unmatched',{n:conflicts})
      auto.disabled=!additions.length||!!stage.bad
      auto.onclick=()=>{
        for(const a of additions){
          const row=fields.find(f=>f.child?.key==='nr'&&!f.input.value&&f.initial==='')
          if(!row)break
          const index=row.child.index
          for(const [key,value] of [['nr',a.nr],['gridconx',a.local[0]],['gridcony',a.local[1]]]){
            const control=form.querySelector('[name=track'+index+'_'+key+']')
            control.value=String(value)
            control.dispatchEvent(new Event('input',{bubbles:true}))
          }
        }
        update()
      }
    }
    panel.refresh=update
  }
  if (k === 'tx') {
    field('text', msg('ui.content'))
    field('pointsize', msg('ui.font.size'), { min: 0 })
    field('cx', msg('ui.width'), { min: 1 })
    field('cy', msg('ui.height'), { min: 1 })
    field('center', msg('ui.alignment'), {
      initial: attr(source, 'center') || 'false',
      options: [
        ['false', msg('ui.left')],
        ['true', msg('ui.centered')],
      ],
    })
  }
  describeFields(form)
  stage = {
    properties: true,
    nodes: [source.cloneNode(true)],
    fields,
    label: msg('ui.properties'),
    locked,
  }
  previewProperties()
  form.scrollTop = 0
}
function previewProperties() {
  const source = selected[0],
    node = source.cloneNode(true)
  const events = [...node.children].filter((e) => e.tagName === 'fbevent')
  let error = '',
    warning = ''
  const childRows = new Map()
  for (const { key, input, initial, min, max, optional, event, child } of stage.fields) {
    const value = key === 'id' && input.value !== initial ? input.value.trim() : input.value
    if (input.validity.badInput) {
      error = msg('ui.invalid.number')
      break
    }
    if (value === initial) continue
    if (optional && !value && !child) {
      node.removeAttribute(key)
      continue
    }
    if (key === 'id') {
      if (!value || /[,;|\r\n]/.test(value)) error = msg('ui.enter.a.valid.id')
      else if (stage.locked) error = msg('ui.id.is.in.use')
      else if ([...doc.querySelectorAll('[id]')].some((e) => e !== source && attr(e, 'id') === value))
        error = msg('ui.duplicate.id')
    }
    if (
      min !== undefined &&
      !(optional && !value) &&
      (!value || !Number.isSafeInteger(+value) || +value < min || +value > max)
    ) {
      error = msg('fieldRange', { min, max })
      break
    }
    if (key === 'slaveblocks') {
      const members = value.split(',').map((s) => s.trim())
      const allowed = new Set(
        [...doc.querySelectorAll('bklist > bk')]
          .filter((e) => e !== source && attr(e, 'virtual') !== 'true')
          .map((e) => e.id),
      )
      if (members.some((id) => !allowed.has(id)) || new Set(members).size !== members.length)
        error = msg('checkMembers')
      else node.setAttribute(key, members.join(','))
      continue
    }
    if (key === 'clearance' || key === 'braking') continue
    if (child) {
      updateChild(node, child, value, childRows)
      continue
    }
    if (event) {
      if (event.action)
        add(node, 'fbevent', { id: value, action: event.action, from: event.from, byroute: event.from })
      else events[event.i].setAttribute('id', value)
    } else node.setAttribute(key, value)
  }
  if (!error && stage.fields.some((f) => (f.child || (isRoundTable(node) && f.key === 'symbolsize')) && f.input.value !== f.initial))
    error = childError(node)
  const k = node.tagName,
    addr = k === 'fb' ? 'addr' : 'addr1'
  if (
    attr(node, 'blockid') &&
    ![...doc.querySelectorAll('bklist > bk,sblist > sb')].some(
      (b) => attr(b, 'id') === attr(node, 'blockid'),
    )
  )
    warning = msg('ui.missing.block') + attr(node, 'blockid')
  if (k === 'bk') {
    stage.nextHardware = undefined
    const dimension = (key) => stage.fields.find((f) => f.key === key).input.valueAsNumber
    const clearance = dimension('clearance'),
      braking = dimension('braking'),
      length = Number(attr(node, 'len'))
    $('trainLimit').textContent = msg('trainLimit', {
      length: length > clearance ? length - clearance : '—',
    })
    const previous = hardware.dimensions?.find((d) => d.id === source.id)
    if (!error) {
      try {
        checkDesign({ clearance, braking }, length, 0)
        if ((previous?.clearance ?? 0) !== clearance || (previous?.braking ?? 0) !== braking) {
          const dimensions = (hardware.dimensions ?? []).filter((d) => d.id !== source.id)
          if (clearance || braking) dimensions.push({ id: node.id, clearance, braking })
          stage.nextHardware = inventory({ ...hardware, dimensions })
        }
      } catch (e) {
        error = e.message
      }
    }
    const changed = (keys) => keys.some((key) => attr(node, key) !== attr(source, key))
    if (
      (stage.nextHardware || changed(['len', 'minlen'])) &&
      +attr(node, 'len') > 0 &&
      +attr(node, 'minlen') > length - clearance
    )
      error = msg('minimumConflict')
    for (const suffix of ['', 'Min']) {
      const low = 'minwaittime' + suffix,
        high = 'maxwaittime' + suffix
      if (changed([low, high]) && Number(attr(node, low) ?? 1) > Number(attr(node, high) ?? 30))
        error = msg('waitConflict')
    }
  }
  if (events.length) {
    const sensors = new Set([...doc.querySelectorAll('fblist > fb')].map((e) => attr(e, 'id')))
    const missing = events.find((e) => attr(e, 'id') && !sensors.has(attr(e, 'id')))
    if (missing) warning = msg('ui.missing.sensor') + attr(missing, 'id')
  }
  if (['fb', 'sg', 'sw'].includes(k) && +attr(node, addr) > 0) {
    const keys = ['iid', 'bus', addr, ...(k !== 'fb' ? ['port1'] : [])]
    const clash = [...doc.querySelectorAll(k + 'list > ' + k)].find(
      (e) =>
        e !== source &&
        keys.every((key) =>
          key === 'iid'
            ? (attr(e, key) || '') === (attr(node, key) || '')
            : +attr(e, key) === +attr(node, key),
        ),
    )
    if (clash) warning = msg('ui.same.address.as') + attr(clash, 'id')
  }
  if (!error && rect(node).join() !== rect(source).join() && !valid([rect(node)], selected))
    error = msg('ui.area.occupied')
  stage.nodes = [node]
  stage.bad = !!error
  if(isRoundTable(node))$('fields').querySelector('.tableGuide')?.refresh()
  const changed = !!stage.nextHardware || !source.isEqualNode(node)
  $('propertyError').textContent = error || warning
  $('propertySave').disabled = stage.bad || !changed
  render()
}
function propertyTarget(e) {
  if (tool !== 'select' || gesture || stage) return
  const hit = items.find((el) => editable(el) && overlap(rect(el), [...cell(point(e)), 1, 1]))
  if (!hit) return
  e.preventDefault()
  selected = [hit]
  editProperties()
}
map.ondblclick = map.oncontextmenu = propertyTarget
$('propertiesOpen').onclick = editProperties
$('propertySave').onclick = applyStage
$('propertyCancel').onclick = () => {
  stage = null
  render()
}
function dismissUnchanged() {
  if (!stage?.properties) return false
  // Invalid input may not have reached the XML preview yet.
  if (stage.fields.some(({ input, initial }) => input.validity.badInput || input.value !== initial))
    return false
  stage = null
  render()
  return true
}
document.addEventListener(
  'click',
  (e) => {
    // The canvas handles its own taps on pointerup. A later click must not
    // immediately dismiss a panel opened by the second tap.
    if (!stage?.properties || map.contains(e.target) || $('properties').contains(e.target)) return
    if (!dismissUnchanged() && e.target.closest('#tools [data-tool],#levels button,#blank,#open')) {
      e.stopPropagation()
      note(msg('ui.apply.or.cancel.property.changes.first'))
    }
  },
  true,
)
function catalog() {
  return [
    ['tk', 'straight', msg('ui.straight')],
    ['tk', 'curve', msg('ui.curve')],
    ['tk', 'dir', msg('ui.direction')],
    ['tk', 'buffer', msg('ui.buffer.stop')],
    ['tk', 'connector', msg('ui.connector')],
    ['sw', 'left', msg('ui.left.turnout')],
    ['sw', 'right', msg('ui.right.turnout')],
    ['sw', 'threeway', msg('ui.three.way.turnout')],
    ['fb', '', msg('ui.sensor')],
    ['bk', '', msg('ui.block')],
    ['sg', 'light', msg('ui.light.signal')],
    ['sg', 'semaphore', msg('ui.semaphore')],
    ['tx', '', 'Text'],
    ['sw', 'crossing', msg('ui.crossing')],
    ['sw', 'dcrossing', msg('ui.double.slip')],
    ['tk', 'concurveleft', msg('leftConnector')],
    ['tk', 'concurveright', msg('rightConnector')],
    ...objectCatalog(),
  ]
}
let replacements = catalog()
function replaceElement() {
  if (stage || selected.length !== 1) return
  const source = selected[0],
    form = $('fields')
  const type = document.createElement('input'),
    orientation = document.createElement('select')
  type.type = 'hidden'
  const grid = document.createElement('div')
  grid.className = 'pieces'
  replacements.forEach((piece, i) => {
    const button = pieceButton(...piece)
    button.onclick = () => {
      type.value = String(i)
      for (const option of grid.children) option.setAttribute('aria-pressed', option === button)
      update()
    }
    grid.appendChild(button)
  })
  orientation.add(new Option(msg('ui.automatic'), ''))
  ;[msg('ui.west'), msg('ui.north'), msg('ui.east'), msg('ui.south')].forEach((name, i) =>
    orientation.add(new Option(name, String(i))),
  )
  const label = document.createElement('label')
  label.textContent = msg('ui.direction')
  orientation.dataset.help = 'ori'
  label.appendChild(orientation)
  form.replaceChildren(label, grid)
  form.scrollTop = 0
  $('propertyTitle').textContent = msg('ui.replace') + (attr(source, 'id') || source.tagName)
  const locked = referenced(selected).length > 0
  const net = railNetwork(items.filter((e) => e !== source))
  const used = new Set([...doc.querySelectorAll('[id]')].map((e) => attr(e, 'id')))
  const ids = new Map()
  describeFields(form)
  stage = {
    properties: true,
    replacement: true,
    label: msg('action.replace'),
    fields: [type, orientation].map((input) => ({ input, initial: '' })),
    nodes: [source],
  }
  function update() {
    let node = source,
      error = '',
      warning = ''
    if (type.value !== '') {
      const [tag, variant] = replacements[+type.value],
        same = tag === source.tagName
      if (!same && locked) error = msg('ui.linked.id.cannot.change.element.class')
      node = same ? source.cloneNode(true) : doc.createElement(tag)
      if (!same) {
        if (!ids.has(tag)) ids.set(tag, freshID(tag, used))
        node.setAttribute('id', ids.get(tag))
        setPosition(node, ...xy(source))
        node.setAttribute('z', z)
        warning = msg('ui.new.id.previous.settings.and.assignments')
      }
      if (tag === 'tx' && !same) {
        node.setAttribute('text', 'Text')
        node.setAttribute('cx', 1)
        node.setAttribute('cy', 1)
      }
      setVariant(node, variant)
      if (isTurnout(variant) && orientation.value === '') {
        const { r } = turnoutPlacement(variant, ...xy(source), net, source)
        node.setAttribute('ori', dirs[r])
      } else
        orientPiece(
          node,
          net,
          orientation.value === '' ? [angle(source), 0, 1, 2, 3] : [+orientation.value],
          selected,
        )
      if (!valid([rect(node)], selected)) error = msg('ui.area.occupied')
      if (
        !error &&
        ports(source).some(
          (p) => railStatus(p, net) === 'joined' && !ports(node).some((q) => q.join() === p.join()),
        )
      )
        warning += msg('ui.an.existing.connection.will.be.lost')
    }
    stage.nodes = [node]
    stage.bad = !!error
    $('propertySave').disabled = stage.bad || node.isEqualNode(source)
    $('propertyError').textContent = error || warning
    render()
  }
  orientation.oninput = update
  update()
}
$('replace').onclick = replaceElement

function applyStage() {
  if (!stage || gesture || stage.bad || (stage.properties && $('propertySave').disabled)) return
  const { nodes, copy, label, properties, target, connection, route, macro, nextHardware } = stage
  stage = null
  change(
    () => {
      if (nextHardware) hardware = nextHardware
      if (macro && (macro.assignments.length || macro.sections.length || macro.dimensions.length))
        hardware = inventory({
          ...hardware,
          assignments: [...hardware.assignments, ...macro.assignments],
          ...(macro.sections.length
            ? { sections: [...(hardware.sections ?? []), ...macro.sections] }
            : {}),
          ...(macro.dimensions.length
            ? { dimensions: [...(hardware.dimensions ?? []), ...macro.dimensions] }
            : {}),
        })
      if (route) applyRoute(route)
      if (target) target.remove()
      if (properties && nodes[0].tagName === selected[0].tagName) {
        selected[0].replaceWith(nodes[0])
        selected = nodes
      } else if (copy || properties) {
        if (properties) selected[0].remove()
        for (const e of nodes) {
          const tag = e.tagName + 'list'
          ;(doc.querySelector('plan > ' + tag) || add(doc.documentElement, tag, {})).appendChild(e)
        }
        selected = nodes
      } else {
        nodes.forEach((e, i) => {
          for (const key of ['x', 'y', 'ori', 'type', 'dir', 'cx', 'cy']) {
            if (e.hasAttribute(key)) selected[i].setAttribute(key, attr(e, key))
          }
        })
      }
    },
    target ? msg('action.replace') : label || msg('ui.paste'),
  )
  if (macro) showHint(tool)
  if (connection) {
    selected = []
    render()
  }
}
function positionControls() {
  const bar = cellMenu ? $('cellMenu') : stage?.properties ? $('properties') : $('group'),
    moving = gesture?.kind === 'move' || gesture?.kind === 'stage'
  const hud = $('distance')
  hud.hidden = true
  if (bar.hidden) return
  const [x, y, w, h] = cellMenu
    ? [...cellMenu, 1, 1]
    : stage?.offset && !moving
      ? stage.offset
      : bounds(stage?.nodes || selected)
  let left = ox + x * scale,
    top = oy + y * scale
  let panel = bar
  if (moving) {
    bar.hidden = true
    const dx = stage ? x - gesture.origin[0] : gesture.dx,
      dy = stage ? y - gesture.origin[1] : gesture.dy
    if (!dx && !dy) return
    if (!stage) {
      left += dx * scale
      top += dy * scale
    }
    hud.textContent =
      stage?.target || gesture.target ? msg('action.replace') : 'ΔX ' + dx + '   ΔY ' + dy
    hud.className = stage?.bad || gesture.bad ? 'bad' : ''
    hud.hidden = false
    panel = hud
  } else if (gesture && !stage?.properties) {
    bar.hidden = true
    return
  }
  const W = map.clientWidth,
    H = map.clientHeight,
    bw = panel.offsetWidth,
    bh = panel.offsetHeight
  const right = left + w * scale,
    bottom = top + h * scale
  const clamp = (n, max) => Math.max(6, Math.min(n, max - 6))
  const midX = clamp((left + right - bw) / 2, W - bw),
    midY = clamp((top + bottom - bh) / 2, H - bh)
  // Try the four sides before docking against an edge for oversized groups.
  const candidates = [
    [midX, top - bh - 10],
    [midX, bottom + 10],
    [right + 10, midY],
    [left - bw - 10, midY],
  ]
  const fits = candidates.filter(([a, b]) => a >= 6 && b >= 6 && a + bw <= W - 6 && b + bh <= H - 6)
  const covered = ([a, b]) =>
    items.reduce((area, e) => {
      const [x, y, w, h] = rect(e),
        l = ox + x * scale,
        t = oy + y * scale
      return (
        area +
        Math.max(0, Math.min(a + bw, l + w * scale) - Math.max(a, l)) *
          Math.max(0, Math.min(b + bh, t + h * scale) - Math.max(b, t))
      )
    }, 0)
  if (cellMenu || stage?.connection || stage?.route) fits.sort((a, b) => covered(a) - covered(b))
  const [px, py] = fits[0] || [midX, top > H - bottom ? 6 : H - bh - 6]
  panel.style.left = Math.round(px) + 'px'
  panel.style.top = Math.round(py) + 'px'
}
function preciseMove() {
  if (!allowedGroup() || stage) return
  stage = {
    nodes: selected.map((e) => e.cloneNode(true)),
    copy: false,
    label: msg('ui.move'),
    offset: bounds(selected),
    context: followTracks ? moveContext() : null,
  }
  $('offsetX').value = $('offsetY').value = '0'
  checkStage()
  $('offsetX').focus()
  $('offsetX').select()
}
function updateOffset() {
  if (!stage?.offset) return
  const dx = $('offsetX').valueAsNumber,
    dy = $('offsetY').valueAsNumber
  if (![dx, dy].every((n) => Number.isSafeInteger(n) && Math.abs(n) <= 10000)) {
    if (stage.context) stage.route = null
    stage.bad = true
    render()
    $('info').textContent = msg('ui.whole.grid.units.up.to.10000')
    return
  }
  const [x, y] = bounds(stage.nodes)
  translate(stage.nodes, stage.offset[0] + dx - x, stage.offset[1] + dy - y)
  checkStage()
}
$('offsetX').oninput = $('offsetY').oninput = updateOffset
$('precise').onclick = preciseMove
$('rotateHere').onclick = turn
function groupControls() {
  library?.refresh(hardware)
  $('language').disabled = !!stage
  const active = !!stage
  $('cellMenu').hidden = !cellMenu
  $('propertiesOpen').hidden = active || selected.length !== 1
  $('replace').hidden = active || selected.length !== 1
  $('properties').hidden = !stage?.properties
  $('group').hidden =
    (workTab === 'names' &&
      !$('workPanel').hidden &&
      !active &&
      $('nameRows').contains(document.activeElement)) ||
    !!stage?.properties ||
    (!active && !allowedGroup())
  $('remove').hidden = $('precise').hidden = $('copy').hidden = $('duplicate').hidden = active
  $('followTracks').disabled = active
  $('offsets').hidden = !stage?.offset
  $('rotateHere').hidden =
    $('flipX').hidden =
    $('flipY').hidden =
      !!stage?.context || !!stage?.offset || !!stage?.connection
  $('turn').hidden = ['select', 'pan', 'connect'].includes(tool)
  $('apply').hidden = $('abort').hidden = !active
  $('apply').disabled = !!stage?.bad
  $('shapeSave').hidden = active || !allowedGroup()
  $('paste').disabled = active || !clipboard.length
  $('remove').disabled = active || !allowedGroup()
  $('turn').disabled = tool === 'pan' || (tool === 'select' && !active && !allowedGroup())
  historyControls()
  positionControls()
  const move = stage?.context ? stage : gesture?.context ? gesture : null
  if (move?.route) {
    const { count, tracks } = move.route
    const summary = count
      ? (count === 1 ? msg('ui.1.connection') : count + msg('ui.connections')) +
        ' · ' +
        tracks.length +
        msg('ui.track.cells')
      : msg('ui.move')
    $('info').textContent = move.reason || summary + (stage ? msg('ui.apply') : '')
  } else if (stage?.target || gesture?.target)
    $('info').textContent = msg('ui.replace') + attr(stage?.target || gesture.target, 'id')
  else if (stage?.connection)
    $('info').textContent =
      (stage.nodes.length === 1
        ? msg('ui.1.new.track.cell')
        : stage.nodes.length + msg('ui.new.track.cells')) + msg('ui.apply')
  else if (stage?.replacement) $('info').textContent = msg('ui.replace.preview')
  else if (stage?.properties) $('info').textContent = msg('ui.properties.preview')
  else if (tool === 'connect')
    $('info').textContent = joinStart ? msg('ui.tap.destination') : msg('ui.tap.a.gap.or.start')
  else if (active)
    $('info').textContent = stage.bad
      ? msg('ui.destination.blocked')
      : msg('ui.preview.drag.or.tap.destination')
}
function fit() {
  let boxes = items.map((e) => rect(e))
  if (stage?.macro) boxes.push(...stage.nodes.map((e) => rect(e)))
  if (!boxes.length) boxes = [[0, 0, 16, 8]]
  const a = Math.min(...boxes.map((b) => b[0])),
    b = Math.min(...boxes.map((v) => v[1]))
  const w = Math.max(...boxes.map((v) => v[0] + v[2])) - a,
    h = Math.max(...boxes.map((v) => v[1] + v[3])) - b
  scale = Math.max(3, Math.min(72, map.clientWidth / (w + 2), map.clientHeight / (h + 2)))
  ox = (map.clientWidth - w * scale) / 2 - a * scale
  oy = (map.clientHeight - h * scale) / 2 - b * scale
  render()
}
function diagnostics() {
  const results = [],
    byID = new Map(),
    addresses = new Map(),
    layers = new Map()
  const drawn = new Set(objects())
  const addIssue = (node, message, info = false) =>
    results.push({
      node,
      message,
      info,
      visible: drawn.has(node) && Number.isFinite(+attr(node, 'z')),
    })
  projectIssues(doc, [...drawn], addIssue)
  const definitions = [
    ...doc.querySelectorAll(
      'tklist > tk, swlist > sw, bklist > bk, fblist > fb, sglist > sg, txlist > tx, sblist > sb, ttlist > tt, colist > co, declist > dec',
    ),
  ]
  const idsOf = (tag) => new Set(definitions.filter((e) => e.tagName === tag).map((e) => attr(e, 'id')))
  const signals = idsOf('sg')
  const blocks = new Set([...idsOf('bk'), ...idsOf('sb')]),
    sensors = idsOf('fb')
  function index(table, key, e) {
    if (!table.has(key)) table.set(key, [])
    table.get(key).push(e)
  }
  for (const e of definitions) {
    const k = e.tagName,
      id = attr(e, 'id'),
      block = attr(e, 'blockid')
    for (const issue of objectIssues(e, blocks, sensors, signals)) addIssue(e, issue)
    if(isRoundTable(e)){
      const edges=tableEdges(e)
      if(new Set(edges.map(e=>e.edge.join())).size!==edges.length)addIssue(e,msg('tt.collision'))
    }
    if (id) index(byID, k + '|' + id, e)
    else addIssue(e, msg('ui.missing.id'))
    if (block && !blocks.has(block)) addIssue(e, msg('ui.missing.block') + block)
    if (k === 'bk') {
      for (const field of ['signal', 'signalR']) {
        const ref = attr(e, field)
        if (ref && !signals.has(ref)) addIssue(e, msg('missingSignal', { id: ref }))
      }
      for (const event of e.querySelectorAll('fbevent')) {
        const sensor = attr(event, 'id')
        if (sensor && !sensors.has(sensor)) addIssue(e, msg('ui.missing.sensor') + sensor)
      }
    }
    if (['fb', 'sg', 'sw', 'co'].includes(k)) {
      for (const indexNumber of k === 'fb' || k === 'co'
        ? ['']
        : k === 'sw'
          ? ['1', '2']
          : ['1', '2', '3', '4']) {
        const address = Number(
          attr(e, 'addr' + indexNumber) ||
            (k === 'sg' && indexNumber === '1' && attr(e, 'addr')) ||
            0,
        )
        const port = k === 'fb' ? 0 : Number(attr(e, 'port' + indexNumber) || 0)
        if (![address, port].every((n) => Number.isSafeInteger(n) && n >= 0))
          addIssue(e, msg('ui.invalid.address.or.port'))
        else if (address || port) {
          const key = JSON.stringify([
            k === 'fb' ? 'input' : 'output',
            attr(e, 'iid') || '',
            +attr(e, 'bus'),
            address,
            port,
          ])
          if (!addresses.get(key)?.includes(e)) index(addresses, key, e)
        }
      }
    }
    if (k === 'sw') {
      if (!attr(e, 'type')) addIssue(e, msg('ui.missing.turnout.type'))
      if (attr(e, 'ori') && !dirs.includes(attr(e, 'ori')))
        addIssue(e, msg('ui.invalid.turnout.direction'))
      if (
        +attr(e, 'addr1') > 0 &&
        +attr(e, 'addr1') === +attr(e, 'addr2') &&
        +attr(e, 'port1') === +attr(e, 'port2')
      )
        addIssue(e, msg('ui.both.turnout.drives.use.the.same'))
    }
    if (drawn.has(e)) index(layers, +attr(e, 'z'), e)
  }
  for (const group of byID.values())
    if (group.length > 1) for (const e of group) addIssue(e, msg('issue.duplicateId'))
  for (const group of addresses.values())
    if (group.length > 1)
      for (const e of group) {
        const other = group.find((n) => n !== e)
        addIssue(e, msg('ui.same.address.as') + attr(other, 'id'))
      }
  for (const nodes of layers.values()) {
    const net = railNetwork(nodes)
    for (const node of nodes) {
      const states = ports(node).map((p) => railStatus(p, net))
      if (states.includes('blocked')) addIssue(node, msg('ui.blocked.connection'))
      const count = states.filter((s) => s === 'open').length
      if (count >= 2 && count === states.length) addIssue(node, msg('isolated'), true)
      if (count) addIssue(node, msg('ui.open.ends') + count, true)
    }
  }
  projectChecks(doc, hardware, drawn, addIssue)
  return results.sort((a, b) => Number(a.info) - Number(b.info))
}
function locateIssue(node) {
  if (stage || gesture) return note(msg('ui.finish.editing.first'))
  if (!desktopPanel() && workTab !== 'names') setWork(false)
  choose('select')
  switchLevel(+attr(node, 'z'))
  selected = [node]
  const [x, y, w, h] = rect(node)
  scale =
    workTab === 'names'
      ? Math.min(Math.max(32, scale), map.clientWidth / (w + 2), map.clientHeight / (h + 2))
      : Math.max(32, scale)
  ox = map.clientWidth / 2 - (x + w / 2) * scale
  oy = map.clientHeight / 2 - (y + h / 2) * scale
  render()
  saveView()
  $('levels')
    .querySelector('[aria-pressed=true]')
    ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
function xmlReport() {
  checkedXML()
  if (original === null) return msg('ui.xml.verified.no.baseline')
  const base = parse(original)
  if (equalXML(base, doc)) return msg('ui.xml.verified.unchanged')
  const names = new Set(
    [...base.documentElement.children, ...doc.documentElement.children].map((e) => e.tagName),
  )
  const changed = []
  for (const tag of names) {
    const group = (d) => [...d.documentElement.children].filter((e) => e.tagName === tag)
    const a = group(base),
      b = group(doc)
    if (a.length !== b.length || a.some((e, i) => !equalXML(e, b[i]))) changed.push(tag)
  }
  return (
    msg('ui.xml.verified.changed.since.opening.or') +
    (changed.join(', ') || msg('ui.document.structure'))
  )
}
const live = document.documentElement ? monitor(() => doc) : null
$('openNames').onclick = $('namesTab').onclick = () => setWork(true, 'names')
$('liveTab').onclick = () => setWork(true, 'live')
let routeMarks = ''
let workTab = 'checks',
  checks = []
function setWork(open, tab = workTab) {
  if (open && (gesture || stage)) return note(msg('ui.finish.editing.first'))
  if (open) hideDrawer()
  if (desktopPanel())
    try {
      localStorage.setItem('niceRoc.tools', open ? tab : '')
    } catch {}
  if (!open || tab !== 'live') live?.stop()
  $('workPanel').scrollTop = 0
  workTab = tab
  $('workArea').classList.toggle('renaming', open && tab === 'names')
  layoutPanel(() => {
    $('workPanel').hidden = !open
  })
  for (const button of document.querySelectorAll('.workTabs button')) {
    const name = button.id.slice(0, -3)
    button.classList.toggle('active', name === tab)
    $(name + 'Pane').hidden = name !== tab
  }
  if (open) refreshWork()
  render()
}
function refreshWork() {
  if (!document.documentElement || $('workPanel').hidden) return
  if (workTab === 'names')
    namesPanel(doc, items, hardware, locateIssue, (apply, label) => {
      if (stage || gesture) return note(msg('ui.finish.editing.first'))
      change(() => {
        hardware = apply()
      }, label)
    })
  if (workTab === 'live') live?.render()
  if (workTab === 'routes')
    routeMarks = routePanel(
      doc,
      objects(),
      () => {
        refreshWork()
        render()
      },
      (fn) => {
        if (stage || gesture) return note(msg('ui.finish.editing.first'))
        change(fn, msg('routes'))
      },
      (node) => referenced([node]).length > 0,
      items,
      locateIssue,
    )
  if (workTab === 'checks') showChecks(diagnostics())
}
function preflight() {
  if (!document.documentElement) return true
  const issues = diagnostics()
  const errors = issues.filter((i) => !i.info).length
  $('inspect').classList.toggle('warning', !!errors)
  $('inspect').title = msg('issueTotals', { errors, hints: issues.length - errors })
  if (errors && !confirm(msg('preflight', { errors }))) {
    if ($('levelDialog').open) $('levelDialog').close()
    setWork(true, 'checks')
    return false
  }
  return true
}
$('inspect').onclick = $('checksTab').onclick = () => setWork(true, 'checks')
function openObjects(start, mode) {
  if (stage || gesture) return note(msg('ui.finish.editing.first'))
  workspace(
    {
      doc,
      level: z,
      visible: objects,
      change,
      backup: beforeDelete,
      links(node) {
        const { links, assigned, sections, dimensions } = references(doc, [node], hardware)
        return [
          ...new Set([
            ...links.map(({ owner, key }) => describeNode(owner) + ' · ' + key),
            ...[...assigned, ...sections, ...dimensions].map((row) => row.id),
          ]),
        ]
      },
      locate(node) {
        if (!desktopPanel()) hideDrawer()
        locateIssue(node)
      },
      selectRoute(node) {
        const origin = objects().find(
          (e) => ['bk', 'sb'].includes(e.tagName) && e.id === attr(node, 'bka'),
        )
        if (origin) switchLevel(Number(attr(origin, 'z')))
        setWork(true, 'routes')
        $('routeList').value = node.id
        $('routeList').dispatchEvent(new Event('change'))
      },
    },
    start,
    mode,
  )
}
$('projectObjects').onclick = () => openObjects(selected.length === 1 ? selected[0] : undefined)
$('objectDetails').onclick = () => {
  if (!dismissUnchanged()) return note(msg('ui.apply.or.cancel.property.changes.first'))
  openObjects(selected[0])
}
$('discoverPaths').onclick = () => openObjects(undefined, 'discover')
$('routeManual').onclick = () => {
  const existing = [...doc.querySelectorAll('plan > stlist > st')].find(
    (e) => e.id === $('routeList').value,
  )
  if (existing) return openObjects(existing)
  const st = freshNode(doc, 'st', z)
  st.setAttribute('bka', $('routeFrom').value)
  st.setAttribute('bkb', $('routeTo').value)
  openObjects(st)
}
$('layoutAssistant').onclick = () => openObjects(undefined, 'assistant')
$('routesTab').onclick = $('sideRoutes').onclick = () => {
  if (!gesture && !stage) choose('select')
  setWork(true, 'routes')
}
$('workClose').onclick = () => setWork(false)
$('refreshChecks').onclick = () => {
  refreshWork()
  render()
}
$('editLengths').onclick = () => {
  if (stage || gesture) return note(msg('ui.finish.editing.first'))
  editSections(doc, hardware, (next) =>
    change(() => {
      hardware = inventory(next)
    }, msg('sections')),
  )
}
function showChecks(issues) {
  checks = issues
  const errors = issues.filter((i) => !i.info).length
  $('inspect').classList.toggle('warning', !!errors)
  $('issueSummary').textContent = msg('issueTotals', { errors, hints: issues.length - errors })
  $('inspect').title = $('issueSummary').textContent
  try {
    $('xmlReport').textContent = xmlReport()
  } catch (error) {
    $('xmlReport').textContent = error.message
  }
  $('issues').replaceChildren(
    ...issues.map(({ node, message, visible, info }) => {
      const button = document.createElement('button')
      button.className = info ? 'infoIssue' : ''
      button.textContent =
        (attr(node, 'id') || node.tagName) +
        ' · ' +
        message +
        ' · ' +
        (visible ? msg('ui.level') + +attr(node, 'z') : msg('ui.hidden.on.plan'))
      button.disabled = !visible
      button.onclick = () => locateIssue(node)
      return button
    }),
  )

  $('issues').scrollTop = 0
}

function proposedTrack(x, y, a, b) {
  const [type, r] = pieceFor(a, b)
  const e = doc.createElement('tk')
  setPosition(e, x, y)
  e.setAttribute('z', z)
  e.setAttribute('ori', dirs[r])
  e.setAttribute('type', type)
  return e
}
// Breadth-first search through free cells. Never cross an existing piece or
// cover a third open port. Prefer continuing straight at equal distance.
function findConnection(start, end, net, boxes) {
  const [sx, sy] = stepFrom(start),
    [tx, ty] = stepFrom(end)
  if (Math.abs(sx - tx) + Math.abs(sy - ty) > 1000) return null
  const queue = [{ x: sx, y: sy, entry: (start[2] + 2) % 4, depth: 1 }],
    seen = new Set()
  const minX = Math.max(0, Math.min(sx, tx) - 6),
    maxX = Math.max(sx, tx) + 6
  const minY = Math.max(0, Math.min(sy, ty) - 6),
    maxY = Math.max(sy, ty) + 6
  // Clip to the bounded search area before indexing even very large labels.
  const blocked = new Set()
  for (const [a, b, w, h] of boxes) {
    for (let y = Math.max(b, minY); y <= maxY && y < b + h; y++)
      for (let x = Math.max(a, minX); x <= maxX && x < a + w; x++) blocked.add(x + ',' + y)
  }
  if (blocked.has(tx + ',' + ty)) return null
  for (let i = 0; i < queue.length && i < 30000; i++) {
    const cur = queue[i],
      { x, y, entry, depth } = cur,
      key = x + ',' + y
    if (seen.has(key) || x < minX || x > maxX || y < minY || y > maxY || depth > 1001) continue
    seen.add(key)
    if (blocked.has(key)) continue
    const goal = x === tx && y === ty,
      exit = (end[2] + 2) % 4
    if (incoming(x, y, net).some((d) => !(i === 0 && d === entry) && !(goal && d === exit))) continue
    if (goal) {
      const path = []
      let out = exit
      for (let p = cur; p; p = p.prev) {
        if (p.entry === out) return null
        path.push(proposedTrack(p.x, p.y, p.entry, out))
        out = (p.entry + 2) % 4
      }
      return path.reverse()
    }
    for (const turn of [2, 1, 3]) {
      const d = (entry + turn) % 4,
        [a, b] = stepFrom([x, y, d])
      if (!seen.has(a + ',' + b))
        queue.push({ x: a, y: b, entry: (d + 2) % 4, depth: depth + 1, prev: cur })
    }
  }
  return null
}
// Freeze the connections crossing the selection boundary for this gesture.
// Only plain, unreferenced track between the selection and a fixed end can flex.
let followTracks = false
$('followTracks').onclick = () => {
  if (stage || gesture) return
  followTracks = !followTracks
  $('followTracks').setAttribute('aria-pressed', String(followTracks))
  if (followTracks && tool !== 'select') choose('select')
  else render()
}
function facing(p) {
  return [...stepFrom(p), (p[2] + 2) % 4]
}
function plainTrack(e) {
  return (
    e.tagName === 'tk' &&
    ['straight', 'curve'].includes(attr(e, 'type') || 'straight') &&
    !e.childNodes.length &&
    [...e.attributes].every(
      (a) =>
        ['id', 'type', 'ori', 'x', 'y', 'z', 'show', 'pre_move_x', 'pre_move_y', 'pre_move_z'].includes(
          a.name,
        ) ||
        (['clone', 'copy'].includes(a.name) && a.value === 'false'),
    )
  )
}
function moveContext() {
  const moving = new Set(selected),
    byPort = new Map(),
    links = [],
    loose = []
  for (const node of items) for (const p of ports(node)) byPort.set(p.join(), node)
  const plain = items.filter((e) => !moving.has(e) && plainTrack(e))
  const locked = new Set(plain.length ? referenced(plain) : [])
  const flexible = new Set(plain.filter((e) => !locked.has(attr(e, 'id'))))
  const skip = new Set(selected)
  for (const p of selected.flatMap(ports)) {
    let end = facing(p),
      node = byPort.get(end.join())
    if (!node) {
      loose.push(p)
      continue
    }
    if (moving.has(node)) continue
    const run = [],
      seen = new Set()
    while (flexible.has(node) && !seen.has(node)) {
      seen.add(node)
      const other = ports(node).find((q) => q[2] !== end[2])
      const next = facing(other),
        neighbor = byPort.get(next.join())
      if (!neighbor) break // Keep a free terminal piece as an anchor.
      if (moving.has(neighbor)) {
        // A chain returning to the group must not be consumed from both sides.
        run.length = 0
        end = facing(p)
        break
      }
      run.push(node)
      node = neighbor
      end = next
    }
    for (const e of run) skip.add(e)
    links.push({ p, end, run })
  }
  const fixed = items.filter((e) => !skip.has(e))
  return { links, loose, fixed, skip: [...skip], net: railNetwork(fixed) }
}
function shiftPort([x, y, d], dx, dy) {
  return [x + dx, y + dy, d]
}
// Near a cell edge prefer the adjacent cell if it joins more open ends.
function snapMove(ctx, dx, dy, p) {
  if (!ctx.loose.length || (!dx && !dy)) return [dx, dy]
  const u = (p[0] - ox) / scale,
    v = (p[1] - oy) / scale
  const fx = u - Math.floor(u) - 0.5,
    fy = v - Math.floor(v) - 0.5
  const score = (a, b) =>
    ctx.loose.filter((q) => railStatus(shiftPort(q, a, b), ctx.net) === 'joined').length
  let best = score(dx, dy),
    result = [dx, dy]
  for (const [x, y] of vectors) {
    if (x * fx + y * fy < 0.32) continue
    const a = dx + x,
      b = dy + y,
      n = score(a, b)
    if (
      n > best &&
      valid(
        selected.map((e) => rect(e, a, b)),
        ctx.skip,
      )
    ) {
      best = n
      result = [a, b]
    }
  }
  return result
}
function routeMove(action, dx, dy) {
  const ctx = action.context
  if (action.route?.dx === dx && action.route.dy === dy) return
  const nodes = selected.map((e) => e.cloneNode(true))
  translate(nodes, dx, dy)
  const route = (action.route = {
    dx,
    dy,
    nodes,
    remove: [],
    tracks: [],
    reused: new Map(),
    count: ctx.links.length,
  })
  action.target = null
  action.reason = ''
  action.bad = false
  if (!dx && !dy) return
  function fail(message) {
    action.bad = true
    action.reason = message
    route.remove = []
    route.tracks = []
  }
  if (
    !valid(
      nodes.map((e) => rect(e)),
      ctx.skip,
    )
  )
    return fail(msg('ui.destination.blocked.cannot.replace.while.preserving'))
  const base = [...ctx.fixed, ...nodes]
  const tasks = ctx.links.map((link) => ({ ...link, start: shiftPort(link.p, dx, dy) }))
  // Reserve short connections first. Retry in reverse order for competing paths.
  function attempt(order) {
    const paths = [],
      occupied = base.slice()
    for (const { start, end, run } of order) {
      const direct = facing(start).join() === end.join()
      const path = direct
        ? []
        : findConnection(
            start,
            end,
            railNetwork(occupied),
            occupied.map((e) => rect(e)),
          )
      if (!path) return null
      paths.push({ path, run })
      occupied.push(...path)
    }
    return paths
  }
  const distance = ({ start, end }) => Math.abs(start[0] - end[0]) + Math.abs(start[1] - end[1])
  tasks.sort((a, b) => distance(a) - distance(b))
  const result = attempt(tasks) || (tasks.length > 1 ? attempt(tasks.reverse()) : null)
  if (!result) return fail(msg('ui.no.clear.path.for.all.connections'))
  for (const { path, run } of result) {
    // Match from the fixed end so extending a straight leaves its IDs in place.
    const reuse = Math.min(run.length, path.length)
    for (let i = 1; i <= reuse; i++) {
      const old = run.at(-i),
        node = path.at(-i)
      const copy = old.cloneNode(true)
      setPosition(copy, ...xy(node))
      if (
        ports(old)
          .map((q) => q[2])
          .sort()
          .join() !==
        ports(node)
          .map((q) => q[2])
          .sort()
          .join()
      ) {
        copy.setAttribute('type', attr(node, 'type'))
        copy.setAttribute('ori', attr(node, 'ori'))
      }
      path[path.length - i] = copy
      route.reused.set(old, copy)
    }
    route.remove.push(...run)
    route.tracks.push(...path)
  }
}
function confirmMove(action) {
  stage = {
    nodes: action.route.nodes,
    context: action.context,
    route: action.route,
    label: msg('ui.move.with.connections'),
  }
  render()
}
function applyRoute(route) {
  const used = new Set([...doc.querySelectorAll('[id]')].map((e) => attr(e, 'id')))
  for (const old of route.remove) {
    const copy = route.reused.get(old)
    if (copy) old.replaceWith(copy)
    else old.remove()
  }
  let list = doc.querySelector('plan > tklist')
  for (const node of route.tracks) {
    if (node.parentNode) continue
    node.setAttribute('id', freshID('tk', used))
    list ??= add(doc.documentElement, 'tklist', {})
    list.appendChild(node)
  }
}
function freshID(tag, used) {
  if (hardware.naming?.enabled && namingTags.includes(tag))
    return nextName(hardware.naming, tag, reserveMetadata(used, hardware))
  let id
  do {
    id = tag + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9)
  } while (used.has(id))
  used.add(id)
  return id
}
function showConnection(nodes) {
  const used = new Set([...doc.querySelectorAll('[id]')].map((e) => attr(e, 'id')))
  for (const e of nodes) e.setAttribute('id', freshID('tk', used))
  joinStart = null
  stage = { copy: true, connection: true, nodes, label: msg('ui.connect') }
  checkStage()
}
// Look along the four axes, stopping at the first occupied cell on each.
// Do not fill a run that would consume an unrelated side connection.
function gapProposal(x, y, net, boxes) {
  if (x < 0 || y < 0) return null
  const arms = []
  for (const [d, [dx, dy]] of vectors.entries()) {
    let distance = Infinity
    for (const [a, b, w, h] of boxes) {
      if (dx && y >= b && y < b + h) {
        if (dx > 0 && a > x) distance = Math.min(distance, a - x)
        if (dx < 0 && a + w <= x) distance = Math.min(distance, x - a - w + 1)
      }
      if (dy && x >= a && x < a + w) {
        if (dy > 0 && b > y) distance = Math.min(distance, b - y)
        if (dy < 0 && b + h <= y) distance = Math.min(distance, y - b - h + 1)
      }
    }
    if (
      distance <= 1001 &&
      net.sockets.has([x + dx * distance, y + dy * distance, (d + 2) % 4].join())
    ) {
      arms.push({ d, dx, dy, distance })
    }
  }
  const adjacent = arms.filter((a) => a.distance === 1)
  const pair = adjacent.length === 2 ? adjacent : arms
  if (pair.length !== 2 || pair[0].distance + pair[1].distance > 1002) return null
  const nodes = [proposedTrack(x, y, pair[0].d, pair[1].d)]
  for (const { d, dx, dy, distance } of pair) {
    for (let i = 1; i < distance; i++) {
      const a = x + i * dx,
        b = y + i * dy
      if (incoming(a, b, net).some((side) => side !== d)) return null
      nodes.push(proposedTrack(a, b, d, (d + 2) % 4))
    }
  }
  return nodes
}
function pieceIcon(tag, type) {
  if (type === 'diagonal')
    return '<svg class="pieceIcon" aria-hidden="true" viewBox="0 0 32 32"><path d="M3 29L29 3" stroke="#21465b" stroke-width="7" stroke-linecap="round"/><path d="M5 27L27 5" stroke="#87a6b7" stroke-width="2" stroke-dasharray="6 4"/></svg>'
  const e = iconDoc.createElement(tag)
  setPosition(e, 0, 0)
  setVariant(e, type)
  if (tag === 'tx') {
    e.setAttribute('text', 'T')
    e.setAttribute('pointsize', 24)
    e.setAttribute('center', 'true')
  }
  if (tag === 'bk') {
    e.setAttribute('id', 'B')
    e.setAttribute('smallsymbol', 'true')
  }
  if (tag === 'sg') e.setAttribute('state', 'red')
  const width = size(e)[0] * 32
  return (
    '<svg class="pieceIcon" aria-hidden="true" viewBox="-4 -4 ' +
    (width + 8) +
    ' ' +
    (size(e)[1] * 32 + 8) +
    '">' +
    symbol(e) +
    '</svg>'
  )
}
function pieceButton(tag, type, name) {
  const button = document.createElement('button')
  button.dataset.piece = type || tag
  button.innerHTML = pieceIcon(tag, type)
  button.append(name)
  return button
}
function orientPiece(node, net, rotations, skip) {
  let best = -Infinity,
    chosen = 0
  for (const r of rotations) {
    node.setAttribute('ori', dirs[r])
    const score =
      ports(node).reduce((s, p) => s + { joined: 2, blocked: -1, open: 0 }[railStatus(p, net)], 0) -
      (valid([rect(node)], skip) ? 0 : 100)
    if (score > best) {
      best = score
      chosen = r
    }
  }
  node.setAttribute('ori', dirs[chosen])
}
function openCell(x, y) {
  if (x < 0 || y < 0 || !valid([[x, y, 1, 1]])) return render()
  selected = []
  lastTap = null
  cellMenu = [x, y]
  const net = railNetwork(items),
    proposal = gapProposal(
      x,
      y,
      net,
      items.map((e) => rect(e)),
    )
  $('cellTitle').textContent = msg('ui.insert') + x + ' / ' + y
  const smart = $('smart')
  smart.textContent = proposal
    ? msg('ui.smart.connection') +
      (proposal.length === 1
        ? attr(proposal[0], 'type') === 'curve'
          ? msg('ui.curve')
          : msg('ui.straight')
        : proposal.length + msg('ui.cells'))
    : msg('ui.smart.connection.choose.ends')
  smart.onclick = () => {
    cellMenu = null
    if (proposal) return showConnection(proposal)
    choose('connect')
    const sides = incoming(x, y, net)
    if (sides.length === 1) connectAt(x, y)
    render()
    note(joinStart ? msg('ui.choose.second.track.end') : msg('ui.tap.two.open.track.ends'))
  }
  const buttons = replacements.map(([tag, type, name]) => {
    const button = pieceButton(tag, type, type === 'straight' ? msg('ui.track.l') : name)
    button.onclick = () => choose(type || tag)
    return button
  })
  const diagonal = pieceButton('tk', 'diagonal', msg('tool.diagonal'))
  diagonal.onclick = () => choose('diagonal')
  buttons.splice(1, 0, diagonal)
  $('pieceList').replaceChildren(...buttons)
  $('pieceList').scrollTop = 0
  render()
}
function closeCell() {
  cellMenu = null
  $('cellMenu').hidden = true
}
$('closeCell').onclick = () => {
  closeCell()
  render()
}
document.addEventListener(
  'pointerdown',
  (e) => {
    if (cellMenu && !$('cellMenu').contains(e.target)) {
      closeCell()
      render()
    }
  },
  true,
)

// The marker is centered on a grid boundary. Hit-test both sides of it.
function connectionCell(p) {
  const net = railNetwork(items)
  let best = cell(p),
    distance = Math.min(18, scale * 0.28)
  for (const port of net.ends) {
    if (railStatus(port, net) !== 'open') continue
    const [x, y, d] = port,
      [dx, dy] = vectors[d]
    const delta = Math.hypot(
      p[0] - ox - scale * (x + 0.5 + dx * 0.5),
      p[1] - oy - scale * (y + 0.5 + dy * 0.5),
    )
    if (delta < distance) {
      distance = delta
      best = [x, y]
    }
  }
  return best
}
function connectAt(x, y) {
  const net = railNetwork(items),
    boxes = items.map((e) => rect(e))
  if (!boxes.some((box) => overlap(box, [x, y, 1, 1]))) {
    const sides = incoming(x, y, net)
    const proposal = gapProposal(x, y, net, boxes)
    if (proposal) return showConnection(proposal)
    // A marker on the boundary may be tapped from the empty side.
    if (sides.length === 1) {
      const [dx, dy] = vectors[sides[0]]
      return connectAt(x + dx, y + dy)
    }
    return note(
      sides.length > 2
        ? msg('ui.more.than.two.connections.choose.a')
        : msg('ui.tap.a.gap.with.two.connections'),
    )
  }
  const ends = net.ends.filter((p) => p[0] === x && p[1] === y && railStatus(p, net) === 'open')
  if (!ends.length) return note(msg('ui.no.open.end.here'))
  if (!joinStart) {
    joinStart = ends
    return
  }
  if (joinStart[0][0] === x && joinStart[0][1] === y) {
    joinStart = null
    return
  }
  let best = null
  for (const start of joinStart)
    for (const end of ends) {
      const path = findConnection(start, end, net, boxes)
      if (path && (!best || path.length < best.length)) best = path
    }
  if (best) showConnection(best)
  else note(msg('ui.no.clear.path.choose.another.destination'))
}

function railMarkers(nodes) {
  const net = railNetwork(nodes)
  let open = 0,
    blocked = 0,
    svg = ''
  for (const port of net.ends) {
    const state = railStatus(port, net)
    if (state === 'joined') continue
    const [x, y, d] = port,
      [dx, dy] = vectors[d]
    const bad = state === 'blocked'
    if (bad) blocked++
    else open++
    svg += `<circle cx="${(x + 0.5 + dx * 0.5) * 32}" cy="${(y + 0.5 + dy * 0.5) * 32}" r="5" fill="${bad ? '#c73c38' : '#f6b745'}" stroke="#fff" stroke-width="1.5"/>`
  }
  $('railCount').textContent = open + msg('ui.open') + blocked + msg('ui.blocked')
  return svg
}
// Snap only where the existing piece exposes the matching side. Existing
// endpoints stay untouched, even when both ends of a run are snapped.
function connectRun(g) {
  if (g.run.length < 2) return
  const net = g.network
  for (const first of [true, false]) {
    if (g.run.length < 2) break
    const [, x, y] = first ? g.run[0] : g.run.at(-1)
    if (!net.cells.has([x, y].join())) continue
    const [, a, b] = first ? g.run[1] : g.run.at(-2)
    const d = vectors.findIndex(([dx, dy]) => x + dx === a && y + dy === b)
    if (!net.sockets.has([x, y, d].join())) {
      g.reason = msg('ui.connection.mismatch.check.turnout.or.curve')
      return
    }
    if (first) g.run.shift()
    else g.run.pop()
  }
  for (const i of new Set([0, g.run.length - 1])) {
    const [type, x, y, r] = g.run[i]
    const ends = trackEnds(type, r)
    if (ends.some((d) => railStatus([x, y, d], net) === 'blocked')) {
      g.reason = msg('ui.connection.mismatch.check.turnout.or.curve')
      return
    }
  }
}
$('railCheck').onclick = () => {
  inspectRails = !inspectRails
  $('railCheck').setAttribute('aria-pressed', String(inspectRails))
  $('railCount').hidden = !inspectRails
  render()
  if (inspectRails) note(msg('ui.yellow.means.open.red.means.blocked'))
}

function nameOutline(node) {
  const [x, y, w, h] = rect(node)
  return `<rect id="nameHighlight" x="${x * 32 - 1}" y="${y * 32 - 1}" width="${w * 32 + 2}" height="${h * 32 + 2}" rx="5" stroke="#e37808" stroke-width="3" fill="#ffb534" fill-opacity=".12" pointer-events="none"/>`
}
function render() {
  let preview = ''
  if (isTurnout(tool)) turnoutHint(gesture?.piece)
  const target = stage?.target || gesture?.target
  const route = stage?.route || gesture?.route
  const hidden = new Set(route ? [...selected, ...route.remove] : stage && !stage.copy ? selected : [])
  if (gesture?.shiftSwitch) hidden.add(gesture.shiftSwitch)
  const visibleItems = items.filter((e) => e !== target && !hidden.has(e))
  if (gesture?.target && gesture.kind === 'move') {
    const node = selected[0].cloneNode(true)
    setPosition(node, ...gesture.boxes[0])
    preview = symbol(node)
  }
  if (stage) {
    const color = stage.bad ? '#d34440' : target ? '#e98a12' : '#008774'
    preview = '<g opacity=".86">' + stage.nodes.map(symbol).join('') + '</g>'
    for (const e of stage.nodes) {
      const [x, y, w, h] = rect(e)
      preview += `<rect x="${x * 32}" y="${y * 32}" width="${w * 32}" height="${h * 32}" stroke="${color}" stroke-width="2" fill="${color}" fill-opacity=".23"/>`
    }
  }
  if (route) {
    if (!stage) preview += route.nodes.map(symbol).join('')
    for (const node of route.tracks) {
      const [x, y] = xy(node)
      preview +=
        symbol(node) +
        '<rect x="' +
        x * 32 +
        '" y="' +
        y * 32 +
        '" width="32" height="32" fill="#24cfaa" fill-opacity=".29" stroke="#00997e" stroke-width=".7"/>'
    }
  }
  if (gesture?.restored) preview += symbol(gesture.restored)
  if (gesture?.piece) preview += symbol(gesture.piece)
  if (gesture?.boxes)
    for (const [x, y, w, h] of gesture.boxes) {
      const c = gesture.bad ? '#d34440' : target ? '#e98a12' : '#008774'
      preview +=
        '<rect x="' +
        x * 32 +
        '" y="' +
        y * 32 +
        '" width="' +
        w * 32 +
        '" height="' +
        h * 32 +
        '" stroke="' +
        c +
        '" fill="' +
        c +
        '" fill-opacity=".26"/>'
    }
  if (gesture?.run && !gesture.piece)
    for (const [type, x, y, r] of gesture.run) {
      preview +=
        '<path transform="translate(' +
        x * 32 +
        ' ' +
        y * 32 +
        ') rotate(' +
        -r * 90 +
        ' 16 16)" d="' +
        trackPath(type) +
        '" stroke="' +
        (gesture.bad ? '#b32b28' : '#008774') +
        '" stroke-width="7" fill="none"/>'
    }
  if (inspectRails || tool === 'connect') {
    const visible = route
      ? [...visibleItems, ...route.nodes, ...route.tracks]
      : stage
        ? [...visibleItems, ...stage.nodes]
        : items
    preview += railMarkers(visible)
    if (joinStart) {
      const [x, y] = joinStart[0]
      preview += `<rect x="${x * 32}" y="${y * 32}" width="32" height="32" fill="#22c6a9" fill-opacity=".4" stroke="#078472" stroke-width="2"/>`
    }
  }
  if (cellMenu)
    preview += `<rect x="${cellMenu[0] * 32}" y="${cellMenu[1] * 32}" width="32" height="32" fill="#30c6a9" fill-opacity=".25" stroke="#078472" stroke-width="2"/>`
  map.innerHTML =
    '<defs><pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#cbdbe4" stroke-width=".55"/></pattern></defs><g transform="translate(' +
    ox +
    ' ' +
    oy +
    ') scale(' +
    scale / 32 +
    ')"><rect width="10000" height="10000" fill="#fff"/><rect width="10000" height="10000" fill="url(#grid)"/>' +
    visibleItems.map(symbol).join('') +
    (workTab === 'names' && !$('workPanel').hidden && selected.length === 1 && !stage
      ? nameOutline(selected[0])
      : '') +
    (workTab === 'routes' && !$('workPanel').hidden ? routeMarks : '') +
    (document.documentElement && !$('workPanel').hidden && workTab === 'checks'
      ? checks
          .filter((i) => i.visible && +attr(i.node, 'z') === z)
          .map((i) => {
            const [x, y, w, h] = rect(i.node)
            return (
              '<rect x="' +
              (x * 32 + 1) +
              '" y="' +
              (y * 32 + 1) +
              '" width="' +
              (w * 32 - 2) +
              '" height="' +
              (h * 32 - 2) +
              '" fill="none" stroke="' +
              (i.info ? '#d99920' : '#d34440') +
              '" stroke-width="2" rx="4"/>'
            )
          })
          .reverse()
          .join('')
      : '') +
    preview +
    '</g>'
  $('zoom').textContent = Math.round((scale / 32) * 100) + ' %'
  const shownTitle = /\.(xml|niceroc)$/i.test(title) ? title : localizedLabel(title)
  $('name').textContent = shownTitle + (dirty || hardwareChanged() ? ' •' : '')
  $('project').textContent = msg('project') + (hardwareChanged() ? ' •' : '')
  $('name').title =
    shownTitle +
    (hardwareChanged()
      ? ' · ' + msg('hardwarePending')
      : dirty
        ? msg('ui.changes.without.a.confirmed.file.save')
        : '')
  $('save').textContent = (pickerAvailable ? msg('save') : msg('exportXML')) + (dirty ? ' •' : '')
  $('undo').disabled = !!stage || !past.length
  $('redo').disabled = !!stage || !future.length

  $('turn').textContent =
    tool === 'select'
      ? msg('action.rotate')
      : isTurnout(tool)
        ? '↻ ' +
          msg(
            rotation === 2
              ? 'branchNeighbor'
              : rotation === 1
                ? 'branchNeighborAlt'
                : rotation === 3
                  ? 'branchAlternate'
                  : 'branchAuto',
          )
        : '↻ ' + ((4 - rotation) % 4) * 90 + '°'

  $('info').textContent =
    selected.length === 1
      ? (attr(selected[0], 'id') || selected[0].tagName) + ' · ' + xy(selected[0]).join(' / ')
      : selected.length
        ? msg('selected', { count: selected.length })
        : msg(items.length === 1 ? 'item' : 'items', { count: items.length })
  groupControls()
}
function point(e) {
  const b = map.getBoundingClientRect()
  return [e.clientX - b.left, e.clientY - b.top]
}
function cell([x, y]) {
  return [Math.floor((x - ox) / scale), Math.floor((y - oy) / scale)]
}
function zoom(f, [x, y] = [map.clientWidth / 2, map.clientHeight / 2]) {
  const next = Math.max(3, Math.min(180, scale * f))
  ox = x - ((x - ox) * next) / scale
  oy = y - ((y - oy) * next) / scale
  scale = next
  render()
}
function pinch() {
  const [[x, y], [a, b]] = [...pointers.values()]
  return {
    kind: 'pinch',
    center: [(x + a) / 2, (y + b) / 2],
    distance: Math.max(1, Math.hypot(x - a, y - b)),
  }
}
function isTurnout(type) {
  return type === 'left' || type === 'right'
}
function turnoutHint(piece) {
  const name = piece
    ? msg('tool.' + attr(piece, 'type')) +
      ' ' +
      ['←', '↑', '→', '↓'][turnoutLegs(attr(piece, 'type'), angle(piece)).straight] +
      ' · '
    : ''
  $('hint').textContent = name + msg('turnoutHint')
}
function fitTurnout(g, x, y) {
  g.shiftSwitch = null
  g.restored = null
  const source = g.target
  let { type, r } = turnoutPlacement(tool, x, y, g.network, source, rotation)
  if (!g.bad && source && (rotation === 2 || rotation === 1)) {
    const hand = rotation === 2 ? tool : tool === 'left' ? 'right' : 'left'
    const next = adjacentTurnout(source, hand, g.network, items)
    if (next === null) {
      g.bad = true
      g.reason = msg('turnoutUnavailable')
    } else if (next) {
      const boxes = [[next.x, next.y, 1, 1]]
      checkDrop(g, boxes, [], true)
      if (!plainTrack(next.target) || g.bad || g.target !== next.target) {
        g.bad = true
        g.reason = msg('turnoutProtected')
      } else if (source.tagName === 'sw') {
        g.shiftSwitch = source
        g.restored = drawingNode('curve', x, y, next.curve)
        boxes.push([x, y, 1, 1])
      }
      g.boxes = boxes
      x = next.x
      y = next.y
      type = hand
      r = next.r
    }
  }
  g.run = [[type, x, y, r]]
  g.piece = drawingNode(...g.run[0])
}
function preview(p) {
  const g = gesture,
    [x, y] = g.start,
    [a, b] = cell(p),
    dx = a - x,
    dy = b - y
  if (g.kind === 'pan') {
    ox = g.ox + p[0] - g.p[0]
    oy = g.oy + p[1] - g.p[1]
  }
  if (g.kind === 'stage') {
    const [left, top] = bounds(stage.nodes)
    stage.dropped =
      dx || dy ? true : g.dropped && a - g.offsetX === g.origin[0] && b - g.offsetY === g.origin[1]
    translate(stage.nodes, a - g.offsetX - left, b - g.offsetY - top)
    if (stage.offset) syncOffset()
    return checkStage()
  }
  if (g.kind === 'box') g.boxes = [[Math.min(x, a), Math.min(y, b), Math.abs(dx) + 1, Math.abs(dy) + 1]]
  if (g.kind === 'move') {
    if (followTracks && (dx || dy || g.context)) {
      g.context ??= moveContext()
      ;[g.dx, g.dy] = snapMove(g.context, dx, dy, p)
      routeMove(g, g.dx, g.dy)
      g.boxes = g.route.nodes.map((e) => rect(e))
    } else {
      g.dx = dx
      g.dy = dy
      g.boxes = selected.map((e) => rect(e, dx, dy))
      checkDrop(g, g.boxes, selected, true)
    }
  }
  if (g.kind === 'draw') {
    const single = !dx && !dy
    const diagonal = tool === 'diagonal' && !single
    const runTool = tool === 'straight' || diagonal
    const type = tool === 'diagonal' ? 'curve' : tool
    g.reason = ''
    g.piece = null
    if (diagonal) {
      const first = Math.abs(dy) > Math.abs(dx) || (Math.abs(dy) === Math.abs(dx) && !!(rotation % 2))
      const candidates = [first, !first].map((vertical) => {
        const option = { run: diagonalRun(x, y, dx, dy, vertical), network: g.network, reason: '' }
        fitDiagonal(option.run, g.network)
        connectRun(option)
        const boxes = option.run.map(([, x, y]) => [x, y, 1, 1])
        const score = option.reason || !valid(boxes) ? -1 : diagonalScore(option.run, g.network)
        return { ...option, score }
      })
      const best = candidates[1].score > candidates[0].score ? candidates[1] : candidates[0]
      g.run = best.run
      g.reason = best.reason
    } else if (tool === 'straight') {
      if (!single) g.verticalFirst ??= Math.abs(dy) > Math.abs(dx)
      g.run = trackRun(x, y, dx, dy, g.verticalFirst, rotation)
      if (g.network) connectRun(g)
    } else {
      g.piece = drawingNode(type, a, b, rotation)
      if (type === 'curve' && !manualCurve) {
        const sides = incoming(a, b, g.network)
        if (sides.length) {
          const [nx, ny] = stepFrom([a, b, sides[0]])
          const previous = items.find(
            (e) =>
              e.tagName === 'tk' &&
              attr(e, 'type') === 'curve' &&
              +attr(e, 'x') === nx &&
              +attr(e, 'y') === ny,
          )
          // When both turns fit, keep a preceding diagonal going.
          const preferred = previous ? (angle(previous) + 2) % 4 : 0
          orientPiece(g.piece, g.network, [preferred, 0, 1, 2, 3], [])
        }
      }
      g.run = [[type, a, b, angle(g.piece)]]
    }
    g.boxes = g.piece ? [rect(g.piece)] : g.run.map(([, x, y]) => [x, y, 1, 1])
    // Snapping a run to one free cell must never enable replacement.
    checkDrop(g, g.boxes, [], single || !runTool, single ? toolPiece(type)[0] : null)
    if (isTurnout(tool)) fitTurnout(g, a, b)
    g.bad = g.bad || !!g.reason || !g.run.length
  }
  render()
}
// Chromium can deliver the click following a touch to a newly opened menu
// under the finger. A fresh pointerdown always starts a new interaction.
let canvasTouch = false
document.addEventListener(
  'pointerdown',
  (event) => {
    canvasTouch = event.pointerType === 'touch' && map.contains(event.target)
  },
  true,
)
document.addEventListener(
  'click',
  (event) => {
    if (canvasTouch && event.detail && !map.contains(event.target)) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    canvasTouch = false
  },
  true,
)
map.onpointerdown = (e) => {
  if (e.button > 1) return
  closeCell()
  map.setPointerCapture(e.pointerId)
  const p = point(e)
  pointers.set(e.pointerId, p)
  if (pointers.size >= 2) {
    lastTap = null
    resetPreview()
    gesture = pinch()
    render()
    return
  }
  const start = cell(p),
    hit = items.find((el) => overlap(rect(el), [...start, 1, 1]))
  let kind =
    stage?.properties || stage?.connection || space || e.button === 1 || tool === 'pan'
      ? 'pan'
      : tool === 'connect'
        ? 'connect'
        : stage
          ? 'stage'
          : tool !== 'select'
            ? 'draw'
            : hit
              ? 'move'
              : 'box'
  if (kind === 'move') {
    if (!selected.includes(hit)) selected = e.shiftKey ? [...selected, hit] : [hit]
    if (selected.some((el) => !editable(el))) kind = 'inspect'
  }
  const tap =
    e.button === 0 && !space && !e.shiftKey && (kind === 'move' || kind === 'box' || stage?.properties)
  gesture = { kind, start, p, ox, oy, hit, tap, slop: e.pointerType === 'touch' ? 10 : 5 }
  if (!tap) lastTap = null
  if (
    kind === 'draw' &&
    (isTurnout(tool) || tool === 'curve' || tool === 'diagonal' || (tool === 'straight' && inspectRails))
  )
    gesture.network = railNetwork(items)
  if (kind === 'stage') {
    const [x, y, w, h] = bounds(stage.nodes)
    const inside = overlap([x, y, w, h], [...start, 1, 1])
    gesture.offsetX = inside ? start[0] - x : 0
    gesture.offsetY = inside ? start[1] - y : 0
    gesture.origin = [x, y]
    gesture.dropped = stage.dropped
  }
  preview(p)
}
// The hover overlay lives only in the rendered SVG. A redraw or pointer
// press clears it without changing selection, history or the plan.
function previewTurnout(p) {
  const [x, y] = cell(p)
  const old = $('turnoutPreview')
  if (old?.dataset.cell === [x, y].join()) return
  old?.remove()
  if (x < 0 || y < 0) return turnoutHint()
  const g = { kind: 'draw', network: railNetwork(items) }
  checkDrop(g, [[x, y, 1, 1]], [], true, 'sw')
  fitTurnout(g, x, y)
  const overlay = document.createElementNS('http://www.w3.org/2000/svg', 'g')
  overlay.id = 'turnoutPreview'
  overlay.dataset.cell = [x, y].join()
  overlay.setAttribute('pointer-events', 'none')
  const color = g.bad ? '#d34440' : g.target ? '#e98a12' : '#008774'
  overlay.innerHTML = [g.piece, g.restored]
    .filter(Boolean)
    .map((piece) => {
      const [a, b] = xy(piece)
      return `<rect x="${32 * a}" y="${32 * b}" width="32" height="32" fill="#fff" stroke="${color}"/>${symbol(piece)}<rect x="${32 * a}" y="${32 * b}" width="32" height="32" fill="${color}" fill-opacity=".16"/>`
    })
    .join('')
  overlay.querySelectorAll('title').forEach((e) => e.remove())
  if (g.bad && g.reason) $('hint').textContent = g.reason
  else turnoutHint(g.piece)
  map.lastElementChild.append(overlay)
}
map.onpointerleave = () => {
  $('turnoutPreview')?.remove()
  if (isTurnout(tool) && !gesture) turnoutHint()
}
map.onpointermove = (e) => {
  if (!gesture && !stage && isTurnout(tool) && !space && !e.buttons && e.pointerType === 'mouse')
    return previewTurnout(point(e))
  if (!pointers.has(e.pointerId) || !gesture) return
  const p = point(e)
  pointers.set(e.pointerId, p)
  if (gesture.kind === 'pinch') {
    if (pointers.size < 2) return
    const old = gesture
    gesture = pinch()
    ox += gesture.center[0] - old.center[0]
    oy += gesture.center[1] - old.center[1]
    zoom(gesture.distance / old.distance, gesture.center)
  } else {
    if (gesture.tap && Math.hypot(p[0] - gesture.p[0], p[1] - gesture.p[1]) <= gesture.slop) return
    gesture.tap = false
    lastTap = null
    preview(p)
  }
}
map.onpointerup = (e) => {
  if (!pointers.delete(e.pointerId) || !gesture) return
  if (gesture.kind === 'pinch') {
    if (!pointers.size) {
      gesture = null
      render()
    }
    return
  }
  const p = point(e),
    g = gesture
  // SVG children are replaced during rendering, so native click/dblclick
  // events on those children are not a reliable gesture boundary.
  if (g.tap && Math.hypot(p[0] - g.p[0], p[1] - g.p[1]) <= g.slop) {
    gesture = null
    if (stage?.properties) {
      lastTap = null
      dismissUnchanged()
      return
    }
    if (g.kind === 'box') return openCell(...g.start)
    if (workTab === 'routes' && !$('workPanel').hidden && ['bk', 'sb'].includes(g.hit?.tagName)) {
      selected = []
      lastTap = null
      return pickBlock(g.hit)
    }
    const previous = lastTap
    lastTap = { hit: g.hit, p, time: e.timeStamp, type: e.pointerType }
    if (
      previous &&
      previous.hit === g.hit &&
      previous.type === e.pointerType &&
      e.timeStamp - previous.time <= 500 &&
      Math.hypot(p[0] - previous.p[0], p[1] - previous.p[1]) <= g.slop * 2
    ) {
      selected = [g.hit]
      editProperties()
    } else render()
    return
  }
  lastTap = null
  preview(p)
  gesture = null
  if (g.kind === 'connect') {
    const target = connectionCell(p),
      start = connectionCell(g.p)
    if (!joinStart && target.join() !== start.join()) connectAt(...start)
    if (!stage) connectAt(...target)
    render()
    return
  }
  if (g.kind === 'box') selected = items.filter((el) => overlap(rect(el), g.boxes[0]))
  if (g.bad)
    note(
      g.reason ||
        (g.run?.length === 0
          ? msg('ui.maximum.1001.track.cells.per.run')
          : msg('ui.no.space.check.grid.cells')),
    )
  else if (g.route && (g.dx || g.dy)) return confirmMove(g)
  else if (g.kind === 'draw' || (g.kind === 'move' && (g.dx || g.dy)))
    change(
      () => {
        if (g.shiftSwitch) {
          setPosition(g.target, ...xy(g.restored))
          g.target.setAttribute('ori', attr(g.restored, 'ori'))
          setPosition(g.shiftSwitch, ...xy(g.piece))
          g.shiftSwitch.setAttribute('ori', attr(g.piece, 'ori'))
          g.shiftSwitch.setAttribute('type', attr(g.piece, 'type'))
          return
        }
        if (g.inPlace) {
          const [, variant] = toolPiece(g.run[0][0])
          setVariant(g.target, variant)
          g.target.setAttribute('ori', dirs[g.run[0][3]])
          return
        }
        if (g.target) g.target.remove()
        if (g.kind === 'draw') g.run.forEach((args) => place(...args))
        else translate(selected, g.dx, g.dy)
      },
      g.target ? msg('action.replace') : g.kind === 'draw' ? msg('ui.draw') : msg('ui.move'),
    )
  render()
}
function syncOffset() {
  const [x, y] = bounds(stage.nodes)
  $('offsetX').value = x - stage.offset[0]
  $('offsetY').value = y - stage.offset[1]
}
function resetPreview() {
  if (stage && gesture?.origin) {
    stage.dropped = gesture.dropped
    const [x, y] = bounds(stage.nodes)
    translate(stage.nodes, gesture.origin[0] - x, gesture.origin[1] - y)
    if (stage.offset) syncOffset()
    checkStage()
  }
}
function cancel() {
  lastTap = null
  resetPreview()
  gesture = null
  pointers.clear()
  space = false
  render()
}
map.onpointercancel = cancel
window.onblur = cancel
map.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    if (!gesture) zoom(Math.exp(-e.deltaY * 0.003), point(e))
  },
  { passive: false },
)
$('tools').onclick = (e) => {
  if (e.target.dataset.tool) {
    rememberTool('tool-' + e.target.dataset.tool)
    choose(e.target.dataset.tool)
  }
}
window.onresize = () => {
  if (library && !desktopPanel() && !$('workPanel').hidden) hideDrawer()
  views.clear()
  fit()
}
$('plus').onclick = () => zoom(1.25)
$('minus').onclick = () => zoom(0.8)
$('fit').onclick = fit
$('undo').onclick = () => historyStep(past, future)
$('redo').onclick = () => historyStep(future, past)
$('turn').onclick = turn
$('copy').onclick = () => copyGroup()
$('duplicate').onclick = () => copyGroup(true)
$('paste').onclick = () => pasteGroup()
$('flipX').onclick = () => transform('flipX')
$('flipY').onclick = () => transform('flipY')
$('apply').onclick = applyStage
$('abort').onclick = () => {
  const macro = stage?.macro
  if (stage?.priorView) [ox, oy, scale] = stage.priorView
  stage = null
  if (macro) showHint(tool)
  cancel()
}
$('remove').onclick = () => {
  if (stage || !allowedGroup()) return
  if (saving || $('deleteDialog').open) return
  reviewRemoval(doc, selected, hardware, [], beforeDelete, (apply) =>
    change(() => {
      hardware = apply()
    }, msg('ui.remove')),
  )
}
function discard() {
  if (hardwareChanged()) return confirm(msg('projectDiscard'))
  return !dirty || confirm(msg('ui.discard.changes.export.a.copy.first'))
}
$('blank').onclick = () => {
  if (discard()) openPlan(newPlanXML(), msg('ui.new.plan'))
}
$('open').onclick = () => $('file').click()
$('file').onchange = async (e) => {
  const f = e.target.files[0]
  e.target.value = ''
  if (!f || !discard()) return
  try {
    const session = planSession,
      stamp = revision,
      buffer = await f.arrayBuffer()
    const result = /\.niceroc$/i.test(f.name)
      ? await readProject(buffer)
      : { xml: new TextDecoder('utf-8', { fatal: true }).decode(buffer) }
    if (session !== planSession || stamp !== revision || stage || gesture)
      return note(msg('ui.plan.changed.save.again'))
    load(result.xml, f.name, result.hardware, result.level)
    remember = true
    checkpoint()
    note(
      rememberCopy(xml(), f.name, msg('ui.opened'))
        ? msg('ui.plan.loaded.local.copy.created')
        : msg('ui.plan.loaded.no.local.backup'),
    )
  } catch (err) {
    note(err.message)
  }
}
// The input file is always read-only. Only a separate, explicitly chosen
// output handle is reused, and only during the current page session.
const pickerAvailable = typeof window.showSaveFilePicker === 'function'
let library
const desktopPanel = () => window.matchMedia('(min-width:951px)').matches
function layoutPanel(update) {
  const width = map.clientWidth,
    height = map.clientHeight
  update()
  if (!doc) return
  const dx = (map.clientWidth - width) / 2,
    dy = (map.clientHeight - height) / 2
  if (!dx && !dy) return
  ox += dx
  oy += dy
  for (const view of views.values()) {
    view[0] += dx
    view[1] += dy
  }
  if (stage?.priorView) {
    stage.priorView[0] += dx
    stage.priorView[1] += dy
  }
  render()
  saveView()
}
function setPanel(open, persist = true) {
  if (open && !desktopPanel() && !$('workPanel').hidden) setWork(false)
  layoutPanel(() => {
    $('libraryPanel').hidden = !open
    $('libraryToggle').setAttribute('aria-expanded', String(open))
  })
  if (persist && desktopPanel()) {
    try {
      localStorage.setItem('niceRoc.panel', String(open))
    } catch {}
  }
}
function hideDrawer() {
  if (!desktopPanel() && !$('libraryPanel').hidden) setPanel(false, false)
}
function yardNodes(macro, left, top) {
  return macro.pieces.map((p) => {
    const node = drawingNode(p.type, left + p.x, top + p.y, p.r)
    node.setAttribute('id', p.id)
    if (p.tableSize) {
      const n = p.tableSize
      node.setAttribute('symbolsize', n)
      add(node, 'track', { nr: 24, gridconx: 0, gridcony: n })
      const stalls = macro.pieces.filter((q) => q.x === n + 1)
      for (const stall of stalls) {
        const y = stall.y
        const nr = (Math.round((6 * (n - 2 * y - 1)) / n) + 48) % 48
        const block = macro.pieces.find((q) => q.y === y && q.type === 'bk')
        add(node, 'track', { nr, gridconx: 2 * n, gridcony: 2 * y + 1, bkid: block.id })
      }
    }
    if (p.type === 'crossing') node.setAttribute('rectcrossing', 'true')
    if (p.length !== undefined)
      configureNode(
        node,
        p.length,
        macro.settings,
        macro.mapping,
        macro.pieces.filter((q) => q.type === 'fb' && q.block === p.id).map((q) => q.id),
      )
    if (p.block) node.setAttribute('blockid', p.block)
    return node
  })
}
function startYard(saved, name) {
  if (stage || gesture) return note(msg('ui.finish.editing.first'))
  const ids = new Set([...doc.querySelectorAll('[id]')].map((e) => attr(e, 'id')))
  closeCell()
  configureYard(
    ids,
    hardware,
    library,
    (macro) => {
      hideDrawer()
      choose('select')
      const [cx, cy] = cell([map.clientWidth / 2, map.clientHeight / 2])
      const left = Math.max(0, cx - Math.floor(macro.span / 2))
      let top = Math.max(0, cy - Math.floor(macro.height / 2))
      // Start below overlapping rows so a second yard is immediately placeable.
      const occupied = items.map((e) => rect(e)).sort((a, b) => a[1] - b[1])
      for (const box of occupied) {
        if (overlap([left, top, macro.span, macro.height], box)) top = box[1] + box[3] + 1
      }
      const nodes = yardNodes(macro, left, top)
      stage = { nodes, copy: true, macro, label: msg('yard'), priorView: [ox, oy, scale] }
      $('hint').textContent = msg('templateMove')
      const size = Math.min(
        scale,
        map.clientWidth / (macro.span + 3),
        map.clientHeight / (macro.height + 4),
      )
      scale = Math.max(3, size)
      ox = (map.clientWidth - macro.span * scale) / 2 - left * scale
      oy = (map.clientHeight - macro.height * scale) / 2 - top * scale
      checkStage()
    },
    (macro) =>
      yardNodes(macro, 0, 0)
        .map((e) => renderSymbol(e, false))
        .join(''),
    saved,
    name,
  )
}
function initLibrary() {
  setupDocking(layoutPanel)
  setupDocking(layoutPanel, true)
  library = createLibrary(
    (recipe, name) => {
      if (recipe.kind === 'shape') {
        if (stage || gesture) return note(msg('ui.finish.editing.first'))
        hideDrawer()
        const group = recipe.parts.map(({ tag, attrs }) => {
          const node = doc.createElement(tag)
          for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
          return node
        })
        pasteGroup(false, group)
      } else if (recipe.kind === 'block') startBlock(undefined, recipe.block, name)
      else startYard(recipe, name)
    },
    manageHardware,
    note,
  )
  $('libraryToggle').onclick = () => setPanel($('libraryPanel').hidden)
  $('libraryClose').onclick = () => setPanel(false)
  $('shapeSave').onclick = () => {
    if (!allowedGroup() || stage || gesture) return
    const [x, y] = bounds(selected)
    const parts = selected.map((e) => {
      const node = layoutCopy(e)
      const [a, b] = xy(node)
      setPosition(node, a - x, b - y)
      return {
        tag: node.tagName,
        attrs: Object.fromEntries([...node.attributes].map((a) => [a.name, a.value])),
      }
    })
    $('shapeTemplateStatus').textContent = ''
    library.bindSave('shapeTemplate', '', () => ({ kind: 'shape', parts }))
    $('shapeDialog').showModal()
  }
  $('sideBlock').onclick = () => startBlock()
  $('sideYard').onclick = () => startYard()
  $('sideHardware').onclick = () => manageHardware()
  let show = desktopPanel()
  try {
    show = show && localStorage.getItem('niceRoc.panel') !== 'false'
  } catch {}
  setPanel(show, false)
  if (desktopPanel())
    try {
      const tab = localStorage.getItem('niceRoc.tools')
      if (tab === 'names' || tab === 'routes' || tab === 'checks') $('workPanel').hidden = false
    } catch {}
}
function startBlock(anchor, saved, name) {
  if (stage || gesture) return note(msg('ui.finish.editing.first'))
  const ids = new Set([...doc.querySelectorAll('[id]')].map((e) => attr(e, 'id')))
  closeCell()
  configureBlock(
    ids,
    hardware,
    (macro) => {
      hideDrawer()
      choose('select')
      const [cx, cy] = cell([map.clientWidth / 2, map.clientHeight / 2])
      const [x, y] = anchor ?? [Math.max(0, cx - Math.floor(macro.span / 2)), Math.max(0, cy)]
      const nodes = macro.parts.map(({ tag, id, offset }) => {
        const node = drawingNode(tag === 'tk' ? 'straight' : tag, x + offset, y, 0)
        node.setAttribute('id', id)
        if (tag === 'bk')
          configureNode(
            node,
            macro.length,
            macro.settings,
            macro.mapping,
            macro.parts.filter((q) => q.tag === 'fb').map((q) => q.id),
          )
        else node.setAttribute('blockid', macro.id)
        return node
      })
      stage = { nodes, copy: true, macro, label: msg('macro') }
      $('hint').textContent = msg('templateMove')
      checkStage()
    },
    library,
    saved,
    name,
  )
}
$('macro').onclick = () => startBlock()
$('cellMacro').onclick = () => startBlock(cellMenu)
$('hardware').onclick = () => manageHardware()
function manageHardware(selectedModule) {
  if (stage || gesture) return note(msg('ui.finish.editing.first'))
  closeCell()
  showInventory(
    doc,
    hardware,
    (next, writes = []) =>
      change(() => {
        for (const { node, attributes } of writes)
          for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value)
        hardware = next
      }, msg('hardware')),
    selectedModule,
  )
}
$('project').onclick = () => {
  if (stage || gesture) return note(msg('ui.finish.editing.first'))
  try {
    const data = checkedXML()
    if (!preflight()) return
    downloadXML(
      projectFile(formatPlanXML(data), hardware, z),
      title.replace(/\.(xml|niceroc)$/i, '').replace(/[\\/:*?"<>|]/g, '_') + '.niceroc',
    )
    rememberCopy(data, title, msg('project'))
    note(msg('projectDone'))
  } catch (error) {
    note(error.message)
  }
}
function suggestedName() {
  if (/\.niceroc$/i.test(title)) return title.slice(0, -8) + '.xml'
  return /\.xml$/i.test(title) ? title : 'plan.xml'
}
function downloadXML(data, name) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    data instanceof Blob ? data : new Blob([data], { type: 'application/xml;charset=utf-8' }),
  )
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
function savePoint(data, name) {
  original = data
  title = name
  // A new save point invalidates previous clean markers in the undo stacks.
  for (const step of [...past, ...future]) step.wasDirty = true
  checkpoint()
  render()
}
function archivePlan(data, name, kind, level = z) {
  const list = snapshots()
  const v = {
    key: Date.now().toString(36) + Math.random().toString(36).slice(2),
    name: kind,
    time: Date.now(),
    title: name,
    data,
    z: level,
    hardware: data === xml() ? hardware : undefined,
    automatic: true,
  }
  const manual = list.filter((s) => !s.automatic)
  // Two exports can share XML while module assignments or section lengths differ.
  const autos = list
    .filter(
      (s) =>
        s.automatic &&
        !(
          s.data === data &&
          s.title === name &&
          s.z === level &&
          JSON.stringify(s.hardware) === JSON.stringify(v.hardware)
        ),
    )
    .slice(0, 4)
  for (;;) {
    try {
      localStorage.setItem(
        snapshotKey,
        JSON.stringify([v, ...autos, ...manual].sort((a, b) => b.time - a.time)),
      )
      return
    } catch (err) {
      if (!autos.length) throw err
      autos.pop()
    }
  }
}
function rememberCopy(data, name, kind) {
  try {
    archivePlan(data, name, kind)
    return true
  } catch {
    return false
  }
}
async function writeVerified(handle, data, expected) {
  const file = await handle.getFile(),
    before = await file.text()
  if (expected !== undefined && before !== expected)
    throw Error(msg('ui.file.changed.externally.choose.save.as'))
  if (expected === undefined && file.size) throw Error(msg('ui.choose.a.new.output.file.existing'))
  if (file.size && before !== data) {
    if (!rememberCopy(before, file.name, msg('ui.before.saving')))
      throw Error(msg('ui.backup.failed.choose.a.new.file'))
  }
  if (before !== data) {
    const stream = await handle.createWritable()
    try {
      await stream.write(data)
      await stream.close()
    } catch (error) {
      try {
        await stream.abort()
      } catch {}
      throw error
    }
  }
  if ((await (await handle.getFile()).text()) !== data)
    throw Error(msg('ui.saved.file.differs.from.plan'))
}
async function saveFile(as = false, download = false) {
  if (saving || gesture || stage) return note(msg('ui.finish.editing.first'))
  const current = doc,
    session = planSession
  saving = true
  try {
    const data = checkedXML(),
      name = suggestedName()
    if (!preflight()) return
    const fileData = formatPlanXML(data)
    if (download || !pickerAvailable) {
      const requested = as ? prompt(msg('ui.xml.filename'), name) : name
      if (!requested?.trim()) return
      const filename =
        requested
          .trim()
          .replace(/[\\/:*?"<>|]/g, '_')
          .replace(/\.xml$/i, '') + '.xml'
      downloadXML(fileData, filename)
      const backed = rememberCopy(data, filename, msg('ui.xml.download'))
      note(
        backed
          ? msg('ui.download.started.check.your.downloads')
          : msg('ui.download.started.local.backup.failed'),
      )
      return
    }
    const reuse = !as && outputFile
    const handle = reuse
      ? outputFile.handle
      : await window.showSaveFilePicker({
          suggestedName: name.replace(/\.xml$/i, '-niceRoc.xml'),
          types: [{ description: 'Rocrail XML', accept: { 'application/xml': ['.xml'] } }],
        })
    if (session !== planSession || doc !== current || data !== xml())
      return note(msg('ui.plan.changed.save.again'))
    await writeVerified(handle, fileData, reuse ? outputFile.data : undefined)
    if (session !== planSession) return
    outputFile = { handle, data: fileData }
    const backed = reuse || rememberCopy(data, handle.name, msg('ui.saved'))
    savePoint(data, handle.name)
    note(backed ? msg('ui.file.saved.and.verified') : msg('ui.file.verified.local.backup.failed'))
  } catch (error) {
    if (error.name !== 'AbortError') note(error.message || msg('ui.save.failed'))
  } finally {
    saving = false
  }
}
$('save').onclick = () => saveFile()
$('saveAs').onclick = () => saveFile(true)
$('exportXML').onclick = () => saveFile(false, true)
window.onkeydown = (e) => {
  if ($('shapeDialog').open || $('commandDialog').open || $('reviewDialog').open) return
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) {
    e.preventDefault()
    openCommands()
    return
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
    e.preventDefault()
    if (!document.querySelector('dialog[open]')) return saveFile(e.shiftKey)
    return
  }
  if (
    e.key === 'Escape' &&
    !$('libraryPanel').hidden &&
    library &&
    !desktopPanel() &&
    !document.querySelector('dialog[open]')
  ) {
    hideDrawer()
    return
  }
  if ($('objectDialog').open) return
  if ($('aboutDialog').open || $('privacyDialog').open || $('deleteDialog').open) return
  if (cellMenu && e.key === 'Escape') {
    closeCell()
    render()
    return
  }
  if (stage?.properties && e.key === 'Escape') {
    e.preventDefault()
    $('propertyCancel').click()
    return
  }
  if (
    $('nameDialog').open ||
    $('yardDialog').open ||
    $('blockDialog').open ||
    $('hardwareDialog').open ||
    $('levelDialog').open ||
    $('lengthDialog').open ||
    $('timeline').open ||
    $('versionsDialog').open ||
    e.target.tagName === 'SELECT' ||
    gesture
  )
    return
  if (stage && e.key === 'Enter' && e.target.tagName !== 'BUTTON') {
    e.preventDefault()
    applyStage()
    return
  }
  if (e.target.tagName === 'INPUT' && e.key !== 'Escape') return
  if (
    !stage &&
    isTurnout(tool) &&
    e.key.toLowerCase() === 'r' &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.altKey
  ) {
    const hovered = $('turnoutPreview')?.dataset.cell.split(',').map(Number)
    turn()
    if (hovered) previewTurnout([ox + (hovered[0] + 0.5) * scale, oy + (hovered[1] + 0.5) * scale])
    return
  }
  if (!stage && tool === 'select' && allowedGroup() && !e.metaKey && !e.ctrlKey && !e.altKey) {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (step) {
      e.preventDefault()
      if (followTracks) {
        const action = { context: moveContext() }
        routeMove(action, ...step)
        if (action.bad) return note(action.reason)
        return confirmMove(action)
      }
      if (
        !valid(
          selected.map((n) => rect(n, ...step)),
          selected,
        )
      )
        return note(msg('ui.destination.blocked'))
      change(() => translate(selected, ...step), msg('ui.move'))
      return
    }
  }
  if ((e.metaKey || e.ctrlKey) && !stage) {
    const action = { c: 'copy', v: 'paste', d: 'duplicate' }[e.key.toLowerCase()]
    if (action && (action === 'paste' ? clipboard.length : allowedGroup())) {
      e.preventDefault()
      $(action).click()
      return
    }
  }
  if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
    space = true
    e.preventDefault()
  }
  if (e.key === 'Escape') {
    if (joinStart) {
      joinStart = null
      render()
      return
    }
    if (stage) $('abort').click()
    else choose('select')
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    $(e.shiftKey ? 'redo' : 'undo').click()
  }
  if (e.key === 'Delete' || e.key === 'Backspace') $('remove').click()
}
window.onkeyup = (e) => {
  if (e.code === 'Space') space = false
}

const snapshotKey = 'niceRoc.snapshots.1'
function snapshots() {
  const list = JSON.parse(localStorage.getItem(snapshotKey) || '[]')
  if (!Array.isArray(list)) throw Error()
  return list
}
function showSnapshots() {
  try {
    const list = snapshots()
    $('versions').replaceChildren(
      ...list.map(
        (v) =>
          new Option(
            (v.automatic ? localizedLabel(v.name) : v.name) +
              ' · ' +
              v.title +
              ' · ' +
              new Date(v.time).toLocaleString(language),
            v.key,
          ),
      ),
    )
    if (list.length) $('versions').selectedIndex = 0
    $('restoreVersion').disabled = $('dropVersion').disabled = !list.length
    $('versionError').textContent = ''
  } catch {
    $('versionError').textContent = msg('ui.local.versions.unavailable')
  }
}
$('versionsOpen').onclick = () => {
  if (stage) return note(msg('ui.apply.or.cancel.the.preview.first'))
  showSnapshots()
  $('versionsDialog').showModal()
}
$('storeVersion').onclick = () => {
  const name = $('versionName').value.trim()
  if (!name) return ($('versionError').textContent = msg('ui.enter.a.name'))
  try {
    const list = snapshots()
    list.unshift({
      key: Date.now().toString(36) + Math.random().toString(36).slice(2),
      name,
      time: Date.now(),
      title,
      data: xml(),
      hardware,
      z,
    })
    localStorage.setItem(snapshotKey, JSON.stringify(list))
    $('versionName').value = ''
    showSnapshots()
  } catch {
    $('versionError').textContent = msg('ui.save.failed.export.xml')
  }
}
function chosenVersion(fn) {
  try {
    const list = snapshots(),
      i = list.findIndex((v) => v.key === $('versions').value)
    if (i < 0) {
      showSnapshots()
      return
    }
    fn(list[i], list, i)
  } catch {
    $('versionError').textContent = msg('ui.version.unavailable')
  }
}
$('restoreVersion').onclick = () =>
  chosenVersion((v) => {
    if (!discard()) return
    load(v.data, v.title, v.hardware)
    hardwareBaseline = JSON.stringify(emptyInventory())
    remember = true
    original = null
    z = v.z
    refresh()
    fit()
    checkpoint()
    render()
    $('versionsDialog').close()
  })
$('dropVersion').onclick = () =>
  chosenVersion((v, list, i) => {
    if (!confirm(msg('deleteVersion', { name: v.name }))) return
    list.splice(i, 1)
    localStorage.setItem(snapshotKey, JSON.stringify(list))
    showSnapshots()
  })

$('exportXML').hidden = !pickerAvailable
function localize() {
  if (document.documentElement) {
    document.documentElement.lang = language
    $('objectTools').replaceChildren(
      ...objectCatalog().map(([tag, key, label]) => {
        const button = pieceButton(tag, key, label)
        button.onclick = () => {
          if (stage || gesture) return note(msg('ui.finish.editing.first'))
          hideDrawer()
          choose(key)
        }
        return button
      }),
    )
    describeFields()
  }
  $('language').value = language
  for (const button of document.querySelectorAll('[data-i18n]'))
    button.textContent = msg(button.dataset.i18n)
  for (const name of ['title', 'aria-label', 'placeholder']) {
    for (const node of document.querySelectorAll('[data-msg-' + name + ']'))
      node.setAttribute(name, msg(node.getAttribute('data-msg-' + name)))
  }
  $('save').title = pickerAvailable ? msg('ui.save.s') : msg('ui.download.xml.s.browser.cannot.confirm')
  // Set toolbar dimensions before restoring the saved viewport.

  for (const button of document.querySelectorAll('#tools [data-tool]')) {
    const piece =
      button.dataset.tool === 'diagonal' ? ['tk', 'diagonal'] : toolPiece(button.dataset.tool)
    if (piece) button.insertAdjacentHTML('afterbegin', pieceIcon(...piece))
  }
}
$('about').onclick = () => {
  $('aboutVersion').textContent = $('releaseVersion').textContent
  $('licenseText').textContent = $('license').content.textContent
  const dialog = $('aboutDialog')
  dialog.querySelector('details').open = false
  dialog.showModal()
  dialog.scrollTop = 0
}
function openCommands() {
  if (gesture || (stage && !dismissUnchanged())) return note(msg('ui.finish.editing.first'))
  closeCell()
  const actions = []
  const context = []
  const seen = new Set()
  const toolAction = (key, label) => {
    if (seen.has(key)) return
    seen.add(key)
    actions.push({
      key: 'tool-' + key,
      label,
      run: () => {
        hideDrawer()
        choose(key)
      },
    })
  }
  for (const node of document.querySelectorAll('#tools [data-tool]'))
    toolAction(node.dataset.tool, msg(node.dataset.i18n))
  for (const [tag, variant, label] of replacements) toolAction(variant || tag, label)
  for (const key of [
    'projectObjects',
    'sideBlock',
    'sideYard',
    'sideHardware',
    'sideRoutes',
    'openNames',
    'inspect',
    'reviewXML',
    'discoverPaths',
    'newLevel',
    'history',
    'versionsOpen',
    'open',
    'save',
    'project',
    'fit',
    'railCheck',
    'about',
    'undo',
    'redo',
    'plus',
    'minus',
  ]) {
    const node = $(key)
    if (!node || node.disabled) continue
    const label = node.getAttribute('aria-label') || node.textContent.trim() || node.title
    actions.push({ key, label, run: () => node.click() })
  }
  const active = selected.length === 1 ? selected[0] : undefined
  if (allowedGroup())
    context.push({ key: 'shape', label: msg('shape.save'), run: () => $('shapeSave').click() })
  if (active) {
    context.push({
      key: 'properties',
      label: msg('ui.properties') + ' · ' + active.id,
      run: () => editProperties(),
    })
    if (active.tagName === 'bk' && attr(active, 'virtual') !== 'true')
      context.push({
        key: 'series',
        label: msg('series'),
        run: () => openObjects(active, 'series'),
      })
  }
  actions.push(
    { key: 'table', label: msg('guide.table'), run: () => openObjects(active, 'table') },
    { key: 'assistant', label: msg('assistant'), run: () => openObjects(undefined, 'assistant') },
    { key: 'events', label: msg('events'), run: () => openObjects(undefined, 'events') },
    { key: 'matrix', label: msg('matrix'), run: () => openObjects(undefined, 'matrix') },
    { key: 'audit', label: msg('guide.routes'), run: () => openObjects(undefined, 'audit') },
  )
  commands(actions, context)
}
$('commandsOpen').onclick = openCommands
$('reviewXML').onclick = () => {
  if (gesture || stage) return note(msg('ui.finish.editing.first'))
  try {
    const report = reviewXML(
      doc,
      original,
      diagnostics().map((i) => (i.node.id || i.node.tagName) + ' · ' + i.message),
    )
    $('reviewSummary').textContent = report.summary
    $('reviewBody').textContent = report.lines.slice(0, 200).join('\n')
    $('reviewLimit').hidden = report.lines.length <= 200
    $('reviewDownload').onclick = () =>
      downloadXML(
        new Blob([[report.summary, ...report.lines].join('\n')], {
          type: 'text/plain;charset=utf-8',
        }),
        'niceRoc-XML.txt',
      )
    $('reviewExport').onclick = () => {
      $('reviewDialog').close()
      saveFile(false, true)
    }
    $('reviewDialog').showModal()
  } catch (error) {
    note(error.message)
  }
}
const iconDoc = parse(empty)
if (document.documentElement) {
  initLibrary()
  setupFieldHelp()
}
localize()
$('language').onchange = () => {
  setLanguage($('language').value)
  replacements = catalog()
  closeCell()
  localize()
  $('storage').textContent = localizedLabel($('storage').textContent)
  $('notice').textContent = ''
  refresh()
  showHint(tool)
  saveView()
}
if (!restore()) {
  demo()
  remember = true
}

if (document.documentElement && desktopPanel()) {
  try {
    const tab = localStorage.getItem('niceRoc.tools')
    if (tab === 'names' || tab === 'routes' || tab === 'checks') setWork(true, tab)
  } catch {}
}

if (document.documentElement) setupStatistics()
