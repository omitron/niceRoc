import { sameRoute, routeIndex, routeNode } from '../core/routes'
import { rect } from '../core/geometry'
import { button, section, el } from './objectControls'
import { t } from '../i18n'

const select = (key: string) => document.querySelector<HTMLSelectElement>('#' + key)!
let current: XMLDocument | undefined
export function pickBlock(node: Element) {
  const from = select('routeFrom'),
    to = select('routeTo')
  if (!from.value || to.value) {
    from.value = node.id
    to.value = ''
  } else to.value = node.id
  to.dispatchEvent(new Event('change'))
}
export function routePanel(
  doc: XMLDocument,
  items: Element[],
  draw: () => void,
  edit: (fn: () => void) => void,
  locked: (node: Element) => boolean,
  visible: Element[],
  locate: (e: Element) => void,
) {
  const from = select('routeFrom'),
    to = select('routeTo'),
    list = select('routeList')
  const save = document.querySelector<HTMLButtonElement>('#saveRoute')!,
    remove = document.querySelector<HTMLButtonElement>('#deleteRoute')!,
    status = document.getElementById('routeStatus')!
  const variant = select('routeVariant')
  variant.onchange = draw
  const blocks = items.filter((e) => ['bk', 'sb'].includes(e.tagName) && e.id)
  const routes = [...doc.querySelectorAll('plan > stlist > st')]
  function fill(field: HTMLSelectElement, nodes: Element[]) {
    const value = current === doc ? field.value : ''
    field.replaceChildren(new Option('—', ''), ...nodes.map((n) => new Option(n.id, n.id)))
    field.value = nodes.some((n) => n.id === value) ? value : ''
  }
  fill(from, blocks)
  fill(to, blocks)
  fill(list, routes)
  // Re-resolve endpoints after changing levels, including the return trip.
  const selectedRoute = routes.find((route) => list.value && route.id === list.value)
  if (selectedRoute) {
    from.value = selectedRoute.getAttribute('bka') ?? ''
    to.value = selectedRoute.getAttribute('bkb') ?? ''
  }
  current = doc
  list.onchange = () => {
    variant.value = ''
    const st = list.value ? routes.find((s) => s.id === list.value) : undefined
    from.value = st?.getAttribute('bka') ?? ''
    to.value = st?.getAttribute('bkb') ?? ''
    draw()
  }
  from.onchange = to.onchange = () => {
    variant.value = ''
    list.value = ''
    draw()
  }
  document.getElementById('reverseRoute')!.onclick = () => {
    variant.value = ''
    const a = from.value
    from.value = to.value
    to.value = a
    list.value = ''
    draw()
  }
  const old = selectedRoute
  remove.disabled =
    !old ||
    !visible.some((e) => blocks.includes(e) && [from.value, to.value].includes(e.id)) ||
    !from.value ||
    !to.value ||
    routes.filter((r) => r.id === old.id).length !== 1 ||
    locked(old)
  remove.onclick = () => {
    if (old && !locked(old)) edit(() => old.remove())
  }
  const a = blocks.find((b) => b.id === from.value),
    b = blocks.find((b) => b.id === to.value)
  const search = a && b ? routeIndex(items)(a, b) : { routes: [], stops: [], truncated: false }
  const trace = document.getElementById('routeTrace')!
  trace.replaceChildren()
  const possible =
    a && b && (!search.routes.length || (old && !search.routes.some((r) => sameRoute(old, r))))
      ? routeIndex(items, true)(a, b).routes.filter((r) =>
          r.path.some(
            (e) =>
              e.tagName === 'co' || e.tagName === 'tt' || e.getAttribute('type') === 'dcrossing',
          ),
        )
      : []
  const choices = [...search.routes, ...possible]
  const index = variant.value
  variant.replaceChildren(
    ...choices.map(
      (r, i) =>
        new Option(
          (r.start ? '+' : '−') +
            ' → ' +
            (r.end ? '+' : '−') +
            ' · ' +
            (i + 1) +
            ' · ' +
            r.commands.map((c) => c.id).join(', ') +
            (possible.includes(r) ? ' · ' + t('path.checkOnly') : ''),
          String(i),
        ),
    ),
  )
  const match = old && choices.findIndex((r) => sameRoute(old, r))
  if (index && choices[+index]) variant.value = index
  else if (match !== undefined && match >= 0) variant.value = String(match)
  variant.disabled = choices.length < 2
  const route = search.routes[+variant.value]
  save.disabled = true
  save.textContent = t(old ? 'routeUpdate' : 'routeAdd')
  status.textContent =
    old && !route ? t('routeUnavailable') : a && b ? t('routeMissing') : t('routePick')
  const manual = old
    ? visible.filter(
        (e) =>
          (['bk', 'sb'].includes(e.tagName) && [from.value, to.value].includes(e.id)) ||
          [...old.children].some(
            (c) =>
              c.tagName === 'swcmd' &&
              e.tagName === (c.getAttribute('type') || 'sw') &&
              e.id === c.id,
          ),
      )
    : []
  const path = choices[+variant.value]?.path
  if (path) {
    const steps = section(trace, t('path.steps'))
    for (const node of path)
      button(steps, 'Z' + (node.getAttribute('z') || 0) + ' · ' + node.id, () => locate(node))
  }
  if (!route) {
    if (search.truncated) status.textContent += '\n' + t('routeSearchStop')
    if (search.stops.length) {
      const trouble = section(trace, t('path.stops'), !path)
      for (const { node, reason, at } of search.stops) {
        const label = t(('path.' + reason) as Parameters<typeof t>[0])
        button(
          trouble,
          label +
            ' · ' +
            node.id +
            ' · Z' +
            (node.getAttribute('z') || 0) +
            ' (' +
            at.join(', ') +
            ')',
          () => locate(node),
        )
      }
    }
    if (path) {
      status.textContent =
        t('path.check') +
        '\n' +
        path
          .filter(
            (e) =>
              e.tagName === 'co' || e.tagName === 'tt' || e.getAttribute('type') === 'dcrossing',
          )
          .map((e) => e.id)
          .join(', ')
      return marks(
        path.filter((e) => visible.includes(e)),
        true,
      )
    }
    if (manual.length) status.textContent += '\n' + t('obj.manualNote')
    return marks(manual, true)
  }
  const st = routeNode(doc, route)
  status.textContent = [st.id, ...route.commands.map((c) => c.id + ' · ' + c.cmd)].join('\n')
  if (search.truncated) status.textContent += '\n' + t('routeSearchStop')
  if (old && !sameRoute(old, route)) {
    status.textContent += '\n' + t('obj.pathWarn')
    const expected = route.commands.map((c) => c.id + ' · ' + c.cmd)
    const actual = [...old.children]
      .filter((e) => e.tagName === 'swcmd')
      .map((e) => e.id + ' · ' + e.getAttribute('cmd'))
    const report = section(trace, t('path.mismatch'), true)
    if (['bkaside', 'bkbside'].some((k) => old.getAttribute(k) !== st.getAttribute(k)))
      el('p', report, t('path.side'))
    for (const s of expected) if (!actual.includes(s)) el('p', report, '+ ' + s)
    for (const s of actual) if (!expected.includes(s)) el('p', report, '− ' + s)
  }
  const ambiguous = route.path.some(
    (e) =>
      ['bk', 'sb', 'sw'].includes(e.tagName) &&
      (!e.id ||
        [
          ...doc.querySelectorAll(e.tagName === 'sw' ? 'swlist > sw' : 'bklist > bk,sblist > sb'),
        ].filter((n) => n.id === e.id).length !== 1),
  )
  const conflict = routes.some(
    (s) =>
      s !== old &&
      (s.id === st.id ||
        ['bka', 'bkb', 'bkaside', 'bkbside'].every(
          (k) => s.getAttribute(k) === st.getAttribute(k),
        )),
  )
  // Only replace simple turnout commands. Never discard actions or extra attributes.
  const protectedRoute =
    old &&
    (['bkaside', 'bkbside'].some((k) => old.getAttribute(k) !== st.getAttribute(k)) ||
      [...old.children].some(
        (c) =>
          c.tagName !== 'swcmd' ||
          !route.commands.some((command) => command.id === c.id) ||
          c.childNodes.length ||
          c.getAttribute('type') !== 'sw' ||
          !['straight', 'turnout'].includes(c.getAttribute('cmd') ?? '') ||
          [...c.attributes].some((a) => !['type', 'id', 'cmd'].includes(a.name)),
      ))
  const unchanged =
    old &&
    old.children.length === st.children.length &&
    [...st.children].every(
      (c, i) =>
        c.id === old.children[i].id &&
        c.getAttribute('cmd') === old.children[i].getAttribute('cmd'),
    )
  if (ambiguous || conflict || protectedRoute) status.textContent += '\n' + t('routeProtected')
  else {
    save.disabled = !!unchanged
    save.onclick = () =>
      edit(() => {
        if (old) {
          for (const child of [...old.children]) child.remove()
          old.append(...st.children)
        } else {
          let parent = doc.querySelector('plan > stlist')
          if (!parent) {
            parent = doc.createElement('stlist')
            doc.documentElement.append(parent)
          }
          parent.append(st)
          list.add(new Option(st.id, st.id, true, true))
        }
      })
  }
  return marks(
    route.path.filter((e) => visible.includes(e)),
    false,
  )
}
function marks(elements: Element[], manual: boolean) {
  return elements
    .map((e) => {
      const [x, y, w, h] = rect(e)
      return (
        '<rect class="routeMark' +
        (manual ? ' manualRoute' : '') +
        '" x="' +
        x * 32 +
        '" y="' +
        y * 32 +
        '" width="' +
        w * 32 +
        '" height="' +
        h * 32 +
        '"/>'
      )
    })
    .join('')
}
