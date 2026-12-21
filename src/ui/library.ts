import { t, language } from '../i18n'
import { encodeLibrary, mergeLibrary, saveRecipe, type Library, type Recipe } from '../core/library'
import type { Inventory } from '../core/project'

const key = 'niceRoc.library.1'
export function createLibrary(
  open: (recipe: Recipe, name: string) => void,
  manage: (name: string) => void,
  notify: (message: string) => void,
) {
  const node = (id: string) => document.getElementById(id)!
  let items: Library = [],
    lastHardware: Inventory | undefined,
    lastLanguage = ''
  let readable = true
  try {
    const raw = localStorage.getItem(key)
    if (raw) items = mergeLibrary([], raw)
  } catch {
    readable = false
  }
  function commit(next: Library) {
    if (!readable) throw Error(t('libraryFailed'))
    try {
      localStorage.setItem(key, encodeLibrary(next))
    } catch {
      throw Error(t('libraryFailed'))
    }
    items = next
    drawTemplates()
  }
  function drawTemplates() {
    node('libraryEmpty').hidden = !!items.length
    node('libraryEmpty').textContent = t(readable ? 'libraryEmpty' : 'libraryFailed')
    ;(node('libraryExport') as HTMLButtonElement).disabled = !items.length
    node('libraryList').replaceChildren(
      ...items.map((item) => {
        const row = document.createElement('div'),
          load = document.createElement('button'),
          remove = document.createElement('button')
        const info = document.createElement('small')
        load.textContent = item.name
        info.textContent =
          (item.recipe.kind === 'shape'
            ? t('shape.title')
            : item.recipe.kind === 'block'
              ? t('macro')
              : t('yard') + ' · ' + item.recipe.tracks) +
          ' · v' +
          item.revision
        load.append(info)
        load.onclick = () => open(item.recipe, item.name)
        remove.textContent = '×'
        remove.setAttribute('aria-label', t('removeTemplate', { name: item.name }))
        remove.onclick = () => {
          if (!confirm(t('removeTemplate', { name: item.name }))) return
          try {
            commit(items.filter((v) => v !== item))
          } catch {
            notify(t('libraryFailed'))
          }
        }
        row.append(load, remove)
        return row
      }),
    )
  }
  function refresh(hardware: Inventory) {
    if (lastHardware === hardware && lastLanguage === language) return
    if (lastLanguage !== language) drawTemplates()
    lastLanguage = language
    lastHardware = hardware
    node('moduleList').replaceChildren(
      ...hardware.modules.map((m) => {
        const used = hardware.assignments.filter((a) => a.module === m.name).length
        const button = document.createElement('button'),
          label = document.createElement('small'),
          bar = document.createElement('meter')
        button.textContent = m.name
        label.textContent = t(m.kind) + ' · ' + used + ' / ' + m.channels
        bar.max = m.channels
        bar.value = used
        if (used === m.channels) label.textContent += ' · ' + t('full')
        button.append(label, bar)
        button.onclick = () => manage(m.name)
        return button
      }),
    )
  }
  const file = node('libraryFile') as HTMLInputElement
  node('libraryImport').onclick = () => file.click()
  file.onchange = async () => {
    const selected = file.files?.[0]
    file.value = ''
    if (!selected) return
    try {
      if (selected.size > 1024 * 1024) throw Error(t('libraryInvalid'))
      const text = await selected.text()
      const before = items.length
      commit(mergeLibrary(items, text))
      notify(t('libraryImported', { count: items.length - before }))
    } catch (error) {
      notify((error as Error).message)
    }
  }
  node('libraryExport').onclick = () => {
    const link = document.createElement('a')
    link.download = 'niceRoc-templates.json'
    link.href = URL.createObjectURL(new Blob([encodeLibrary(items)], { type: 'application/json' }))
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
  function bindSave(id: string, name: string, read: () => Recipe) {
    const field = node(id + 'Name') as HTMLInputElement
    const status = node(id + 'Status')
    field.value = name
    status.textContent = ''
    node(id + 'Save').onclick = () => {
      try {
        const label = field.value.trim()
        const next = saveRecipe(items, label, read())
        if (
          items.some((entry) => entry.name === label) &&
          !confirm(t('replaceTemplate', { name: label }))
        )
          return
        commit(next)
        status.textContent = t('librarySaved', { name: label, revision: next[0].revision })
      } catch (error) {
        status.textContent = (error as Error).message
      }
    }
  }
  return { refresh, bindSave, templates: () => items }
}
export type LibraryPanel = ReturnType<typeof createLibrary>
