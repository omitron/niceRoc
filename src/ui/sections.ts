import { describeFields } from './help'
import { t } from '../i18n'
import type { Inventory } from '../core/project'

export function editSections(doc: XMLDocument, data: Inventory, commit: (next: Inventory) => void) {
  const dialog = document.querySelector<HTMLDialogElement>('#lengthDialog')!
  const list = document.getElementById('lengthFields')!
  const error = document.getElementById('lengthError')!
  const values = new Map(data.sections?.map((s) => [s.id, s.length]))
  const sensors = [...doc.querySelectorAll('plan > fblist > fb')]
  const fields = new Map<string, HTMLInputElement>()
  list.replaceChildren()
  for (const sensor of sensors) {
    if (!sensor.id || sensors.filter((s) => s.id === sensor.id).length !== 1) continue
    const label = document.createElement('label'),
      input = document.createElement('input')
    label.textContent = [sensor.getAttribute('blockid'), sensor.id].filter(Boolean).join(' · ')
    input.dataset.help = 'section'
    input.type = 'number'
    input.min = '1'
    input.value = String(values.get(sensor.id) ?? '')
    label.append(input)
    list.append(label)
    fields.set(sensor.id, input)
  }
  error.textContent = fields.size ? '' : t('noSection')
  document.getElementById('applyLengths')!.onclick = () => {
    for (const [id, input] of fields) {
      if (!input.validity.valid || (input.value && !Number.isSafeInteger(input.valueAsNumber))) {
        error.textContent = t('sectionError')
        return
      }
      if (input.value) values.set(id, input.valueAsNumber)
      else values.delete(id)
    }
    dialog.close()
    const sections = [...values].map(([id, length]) => ({ id, length }))
    if (JSON.stringify(sections) !== JSON.stringify(data.sections ?? [])) commit({ ...data, sections })
  }
  describeFields(list)
  dialog.showModal()
}
