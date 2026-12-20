import { designer } from './designer'
import { templateSettings } from './blockSettings'
import type { LibraryPanel } from './library'
import type { BlockSpec } from '../core/library'
import { t } from '../i18n'
import { availableInputs, planBlock } from '../core/block'
import type { Inventory } from '../core/project'

export function configureBlock(
  ids: Set<string>,
  hardware: Inventory,
  accept: (proposal: ReturnType<typeof planBlock>) => void,
  library: LibraryPanel,
  saved?: BlockSpec,
  name = '',
) {
  const input = (key: string) => document.getElementById(key) as HTMLInputElement
  const dialog = document.getElementById('blockDialog') as HTMLDialogElement
  const module = document.getElementById('blockModule') as HTMLSelectElement
  const previous = module.value
  module.replaceChildren(new Option(t('unassigned'), ''))
  for (const m of hardware.modules.filter((m) => m.kind === 'input')) {
    const free = availableInputs(hardware, m.name).length
    module.add(new Option(t('templateFree', { name: m.name, free }), m.name))
  }
  if ([...module.options].some((o) => o.value === previous)) module.value = previous
  const summary = document.getElementById('blockSummary')!
  const preview = document.getElementById('previewBlock') as HTMLButtonElement
  const keys = ['entrySensor', 'mainSensor', 'exitSensor']
  if (saved) {
    input('blockPrefix').value = saved.prefix
    input('blockLength').value = String(saved.length)
    input('blockSpan').value = String(saved.span)
    keys.forEach(
      (key, i) => (input(key).checked = saved.detection[i === 2 ? saved.detection.length - 1 : i]),
    )
    module.value = ''
  }
  if (hardware.naming?.enabled) input('blockPrefix').value = hardware.naming.area
  const prefs = templateSettings('blockSettings', saved)
  const design = designer(saved, hardware, update)
  const spec = () => ({
    ...prefs(),
    prefix: input('blockPrefix').value.trim(),
    length: input('blockLength').valueAsNumber,
    span: input('blockSpan').valueAsNumber,
    ...design.spec(),
  })
  library.bindSave('blockTemplate', name, () => ({ kind: 'block', block: spec() }))
  function update() {
    try {
      const proposal = planBlock({ ...spec(), module: module.value }, ids, hardware, design.pins())
      design.assigned(
        proposal.assignments,
        proposal.parts.filter((p) => p.tag === 'fb').map((p) => p.id),
      )
      summary.textContent = t('templatePreview', {
        id: proposal.id,
        count: proposal.needed,
        size: proposal.span,
      })
      for (const a of proposal.assignments)
        summary.append(document.createElement('br'), a.id + ' → ' + a.module + ' · ' + a.channel)
      preview.disabled = false
      return proposal
    } catch (error) {
      design.assigned([], [])
      summary.textContent = (error as Error).message
      preview.disabled = true
    }
  }
  dialog.oninput = update
  dialog.onchange = update
  preview.onclick = () => {
    const proposal = update()
    if (!proposal) return
    dialog.close()
    accept(proposal)
  }
  update()
  dialog.showModal()
}
