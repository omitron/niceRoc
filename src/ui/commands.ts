import { t } from '../i18n'
import { el, button, describe } from './objectControls'

type Action = { key: string; label: string; run: () => void }
const storeKey = 'niceRoc.recentTools.1'
function recent(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(storeKey) ?? '[]')
    if (Array.isArray(list)) return list.filter((k) => typeof k === 'string').slice(0, 5)
  } catch {}
  return []
}
export function rememberTool(key: string) {
  try {
    localStorage.setItem(
      storeKey,
      JSON.stringify([key, ...recent().filter((k) => k !== key)].slice(0, 5)),
    )
  } catch {}
}
export function commands(actions: Action[], context: Action[]) {
  const d = document.querySelector<HTMLDialogElement>('#commandDialog')!
  d.replaceChildren()
  const bar = el('div', d)
  bar.className = 'objActions'
  el('strong', bar, t('guide.title'))
  button(bar, t('ui.close'), () => d.close())
  const search = el('input', d)
  search.type = 'search'
  search.placeholder = t('guide.search')
  describe(search, search.placeholder)
  const intro = el('details', d)
  el('summary', intro, t('guide.start'))
  const help = el('ol', intro)
  for (const line of [t('guide.step1'), t('guide.step2'), t('guide.step3')]) el('li', help, line)
  const body = el('div', d)
  body.className = 'commandResults'
  function update() {
    body.replaceChildren()
    const q = search.value.toLowerCase().trim().split(/\s+/)
    intro.hidden = !!search.value
    const shown = new Set<string>()
    function group(label: string, list: Action[]) {
      const visible = list.filter(
        (a) => !shown.has(a.key) && q.every((s) => a.label.toLowerCase().includes(s)),
      )
      if (!visible.length) return
      el('h3', body, label)
      const grid = el('div', body)
      for (const action of visible) {
        shown.add(action.key)
        const b = button(grid, action.label, () => {
          d.close()
          rememberTool(action.key)
          action.run()
        })
        b.dataset.command = action.key
      }
    }
    group(t('guide.context'), context)
    if (!search.value)
      group(
        t('guide.recent'),
        recent().flatMap((k) => actions.filter((a) => a.key === k)),
      )
    group(t('guide.tools'), actions)
    if (!shown.size) el('p', body, t('guide.empty'))
  }
  search.oninput = update
  search.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      d.close()
      return
    }
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault()
      const first = body.querySelector('button')
      if (e.key === 'Enter') first?.click()
      else first?.focus()
    }
  }
  update()
  d.showModal()
  search.focus()
}
