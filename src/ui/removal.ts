import { t } from '../i18n'
import { describeNode, planRemoval } from '../core/removal'
import type { Inventory } from '../core/project'

export function reviewRemoval(
  doc: XMLDocument,
  nodes: Element[],
  hardware: Inventory,
  levels: { id: number; name: string; count: number; total: number }[],
  backup: () => boolean,
  commit: (apply: () => Inventory) => void,
) {
  const plan = planRemoval(doc, nodes, hardware)
  if (!levels.length && !plan.blocked.size && !plan.cleanup.size) return commit(plan.apply)
  const el = (id: string) => document.getElementById(id)!
  const dialog = el('deleteDialog') as HTMLDialogElement
  const confirm = el('deleteConfirm') as HTMLButtonElement
  const input = el('deleteInput') as HTMLInputElement
  const blocked = plan.blocked.size > 0
  const names = levels.map((l) => 'Z ' + l.id + ' · ' + l.name + ' (' + l.count + '/' + l.total + ')')
  const phrase = levels.map((l) => 'Z ' + l.id).join(', ')
  ;(el('deleteNodes') as HTMLDetailsElement).open = false
  el('deleteTitle').textContent = t(levels.length ? 'removeLevels' : 'removeSelection')
  el('deleteScope').textContent = levels.length
    ? t('levelImpact') + ' ' + names.join(' · ')
    : t('selectionImpact', { count: nodes.length })
  function list(id: string, lines: string[]) {
    const section = el(id)
    section.hidden = !lines.length
    section.querySelector('ul')!.replaceChildren(
      ...lines.map((line) => {
        const li = document.createElement('li')
        li.textContent = line
        return li
      }),
    )
  }
  list('deleteNodes', nodes.map(describeNode))
  list('deleteCleanup', [...plan.cleanup])
  list('deleteBlocked', [...plan.blocked])
  el('deletePrompt').hidden = blocked || !phrase
  el('deletePhrase').textContent = t('confirmLevel', { phrase })
  el('deleteBackup').hidden = blocked
  el('deleteError').textContent = ''
  input.value = ''
  const ready = () => !blocked && (!phrase || input.value === phrase)
  confirm.disabled = !ready()
  confirm.hidden = blocked
  input.oninput = () => {
    confirm.disabled = !ready()
  }
  confirm.onclick = () => {
    if (!dialog.open || !ready()) return
    if (!backup()) {
      el('deleteError').textContent = t('deleteBackupFailed')
      return
    }
    dialog.close()
    commit(plan.apply)
  }
  dialog.showModal()
  dialog.scrollTop = 0
}
