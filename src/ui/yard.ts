import { describeFields } from './help'
import { templateSettings } from './blockSettings'
import { t } from '../i18n'
import type { Inventory } from '../core/project'
import type { BlockSpec, YardSpec } from '../core/library'
import { planYard } from '../core/yard'
import type { LibraryPanel } from './library'

export function configureYard(
  ids: Set<string>,
  hardware: Inventory,
  library: LibraryPanel,
  accept: (yard: ReturnType<typeof planYard>) => void,
  draw: (yard: ReturnType<typeof planYard>) => string,
  saved?: YardSpec,
  name = '',
) {
  const input = (key: string) => document.getElementById(key) as HTMLInputElement
  const dialog = document.getElementById('yardDialog') as HTMLDialogElement
  const blocks: BlockSpec[] = [
    saved?.block ?? { prefix: 'Y', span: 7, length: 0, detection: [true, true, true] },
  ]
  const source = document.getElementById('yardSource') as HTMLSelectElement
  source.replaceChildren(new Option(t(saved ? 'yardEmbedded' : 'standardBlock'), '0'))
  for (const item of library.templates()) {
    if (item.recipe.kind !== 'block') continue
    blocks.push(item.recipe.block)
    source.add(new Option(item.name + ' · v' + item.revision, String(blocks.length - 1)))
  }
  const count = input('yardCount'),
    mode = input('yardMode'),
    prefix = input('yardPrefix')
  const inputs = input('yardInputs'),
    outputs = input('yardOutputs')
  const doubles = document.getElementById('yardDouble')!
  const summary = document.getElementById('yardSummary')!
  const preview = document.getElementById('previewYard') as HTMLButtonElement
  mode.value = saved?.mode ?? 'through'
  count.value = String(saved?.tracks ?? 6)
  prefix.value = hardware.naming?.enabled ? hardware.naming.area : blocks[0].prefix
  inputs.checked = outputs.checked = false
  const direction = input('yardDirection')
  direction.value = saved?.direction ?? ''
  const padding = input('yardPadding')
  padding.value = String(saved?.padding ?? 0)
  const diagram = document.getElementById('assemblyPreview')!
  const special = () => mode.value === 'loop' || mode.value === 'shed'
  const rowCount = () => count.valueAsNumber * (mode.value === 'pair' ? 2 : 1)
  const rows = Array.from({ length: 24 }, (_, i) => {
    const box = document.createElement('input'),
      label = document.createElement('label')
    box.dataset.help = 'double'
    box.type = 'checkbox'
    box.checked = saved?.double.includes(i + 1) ?? false
    label.append(box, String(i + 1))
    return label
  })
  doubles.replaceChildren(...rows)
  describeFields(doubles)
  let prefs = templateSettings('yardSettings', blocks[0])
  function recipe(): YardSpec {
    const tracks = mode.value === 'loop' ? 2 : count.valueAsNumber
    const double = rows.flatMap((row, i) =>
      i < (mode.value === 'loop' ? 2 : rowCount()) && row.querySelector('input')!.checked
        ? [i + 1]
        : [],
    )
    return {
      kind: 'yard',
      block: {
        lengths: blocks[+source.value].lengths,
        clearance: blocks[+source.value].clearance,
        braking: blocks[+source.value].braking,
        span: blocks[+source.value].span,
        length: blocks[+source.value].length,
        detection: blocks[+source.value].detection,
        ...prefs(),
        prefix: prefix.value.trim(),
      },
      tracks,
      double,
      padding: padding.valueAsNumber,
      ...(!special() && direction.value ? { direction: direction.value as 'east' | 'west' } : {}),
      mode: mode.value as YardSpec['mode'],
    }
  }
  function update() {
    const hint = document.getElementById('assemblyHint')!
    hint.hidden = !special()
    hint.textContent = t(mode.value === 'loop' ? 'macro.loopHint' : 'macro.shedHint')
    direction.parentElement!.hidden = special()
    count.parentElement!.hidden = mode.value === 'loop'
    diagram.replaceChildren()
    input('pairHelp').hidden = mode.value !== 'pair'
    rows.forEach((row, i) => (row.hidden = i >= (mode.value === 'loop' ? 2 : rowCount())))
    const details = document.getElementById('yardAssignments')!
    const lines = document.getElementById('yardLines')!
    details.hidden = true
    try {
      const yard = planYard(recipe(), ids, hardware, inputs.checked, outputs.checked)
      const { blocks, sensors, switches, span, height } = yard
      diagram.setAttribute('viewBox', [-5, -5, span * 32 + 10, height * 32 + 10].join(' '))
      diagram.innerHTML = draw(yard)
      summary.textContent = t('yardStats', { blocks, sensors, switches, span, height })
      lines.textContent = yard.assignments
        .map((a) => a.id + ' → ' + a.module + ' · ' + a.channel)
        .join('\n')
      details.hidden = !yard.assignments.length
      preview.disabled = false
      return yard
    } catch (error) {
      summary.textContent = (error as Error).message
      preview.disabled = true
    }
  }
  source.oninput = () => {
    prefs = templateSettings('yardSettings', blocks[+source.value])
    prefix.value = hardware.naming?.enabled ? hardware.naming.area : blocks[+source.value].prefix
  }
  dialog.oninput = update
  dialog.onchange = update
  preview.onclick = () => {
    const yard = update()
    if (yard) {
      dialog.close()
      accept(yard)
    }
  }
  library.bindSave('yardTemplate', name, recipe)
  update()
  dialog.showModal()
}
