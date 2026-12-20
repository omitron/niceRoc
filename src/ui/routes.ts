import { findRoute, routeNode } from '../core/routes'
import { rect } from '../core/geometry'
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
) {
  const from = select('routeFrom'),
    to = select('routeTo'),
    list = select('routeList')
  const save = document.querySelector<HTMLButtonElement>('#saveRoute')!,
    remove = document.querySelector<HTMLButtonElement>('#deleteRoute')!,
    status = document.getElementById('routeStatus')!
  const blocks = items.filter((e) => e.tagName === 'bk' && e.id)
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
    const st = list.value ? routes.find((s) => s.id === list.value) : undefined
    from.value = st?.getAttribute('bka') ?? ''
    to.value = st?.getAttribute('bkb') ?? ''
    draw()
  }
  from.onchange = to.onchange = () => {
    list.value = ''
    draw()
  }
  document.getElementById('reverseRoute')!.onclick = () => {
    const a = from.value
    from.value = to.value
    to.value = a
    list.value = ''
    draw()
  }
  const old = selectedRoute
  remove.disabled =
    !old || !from.value || !to.value || routes.filter((r) => r.id === old.id).length !== 1 || locked(old)
  remove.onclick = () => {
    if (old && !locked(old)) edit(() => old.remove())
  }
  const a = blocks.find((b) => b.id === from.value),
    b = blocks.find((b) => b.id === to.value)
  const route = a && b && findRoute(items, a, b)
  save.disabled = true
  save.textContent = t(old ? 'routeUpdate' : 'routeAdd')
  status.textContent =
    old && !route ? t('routeUnavailable') : a && b ? t('routeMissing') : t('routePick')
  if (!route) return ''
  const st = routeNode(doc, route)
  status.textContent = [st.id, ...route.commands.map((c) => c.id + ' · ' + c.cmd)].join('\n')
  const ambiguous = route.path.some(
    (e) =>
      ['bk', 'sw'].includes(e.tagName) &&
      (!e.id ||
        [...doc.querySelectorAll(e.tagName + 'list > ' + e.tagName)].filter((n) => n.id === e.id)
          .length !== 1),
  )
  const conflict = routes.some(
    (s) =>
      s !== old &&
      (s.id === st.id ||
        ['bka', 'bkb', 'bkaside', 'bkbside'].every((k) => s.getAttribute(k) === st.getAttribute(k))),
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
        c.id === old.children[i].id && c.getAttribute('cmd') === old.children[i].getAttribute('cmd'),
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
  return route.path
    .map((e) => {
      const [x, y, w, h] = rect(e)
      return (
        '<rect class="routeMark" x="' +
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
