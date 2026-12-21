import { drawPorts, type Write } from './ports'
import { t } from '../i18n'
import { inventory, type Inventory, type Assignment } from '../core/project'

export function showInventory(
  plan: XMLDocument,
  initial: Inventory,
  commit: (next: Inventory, writes?: Write[]) => void,
  selectedModule = '',
) {
  let data = initial
  const node = (id: string) => document.getElementById(id)!
  const name = node('moduleName') as HTMLInputElement
  const kind = node('moduleKind') as HTMLSelectElement
  const count = node('moduleSize') as HTMLInputElement
  const module = node('moduleSelect') as HTMLSelectElement
  const target = node('moduleTarget') as HTMLSelectElement
  const channel = node('moduleChannel') as HTMLInputElement
  const picker = node('profilePicker') as HTMLSelectElement
  const profileName = node('profileName') as HTMLInputElement
  const defaults = [
    { name: 'GBM16TS', kind: 'input', channels: 16 },
    { name: 'ReadyServo8', kind: 'output', channels: 8 },
  ]
  function profiles() {
    return [...defaults, ...(data.profiles ?? [])]
  }
  function drawProfiles() {
    picker.replaceChildren(
      new Option(t('custom'), ''),
      ...profiles().map(
        (p) => new Option(p.name + ' · ' + p.channels + ' · ' + t(p.kind as 'input' | 'output'), p.name),
      ),
    )
  }
  drawProfiles()
  picker.onchange = () => {
    const p = profiles().find((p) => p.name === picker.value)
    if (p) {
      kind.value = p.kind
      count.value = String(p.channels)
    }
  }
  kind.onchange = count.oninput = () => {
    picker.value = ''
  }
  node('saveProfile').onclick = () => {
    const label = profileName.value.trim(),
      channels = count.valueAsNumber
    if (
      !label ||
      profiles().some((p) => p.name === label) ||
      !Number.isInteger(channels) ||
      channels < 1 ||
      channels > 4096
    ) {
      alert.textContent = t('profileError')
      return
    }
    update(
      {
        ...data,
        profiles: [
          ...(data.profiles ?? []),
          { name: label, channels, kind: kind.value as 'input' | 'output' },
        ],
      },
      module.value,
    )
    drawProfiles()
    picker.value = label
    profileName.value = ''
    alert.textContent = t('profileSaved')
  }
  const alert = node('moduleError')
  function update(next: Inventory, selected: string, writes?: Write[]) {
    data = inventory(next)
    commit(data, writes)
    render(selected)
  }
  function render(selected: string) {
    alert.textContent = ''
    module.replaceChildren(...data.modules.map((m) => new Option(m.name, m.name)))
    if (data.modules.some((m) => m.name === selected)) module.value = selected
    const current = data.modules.find((m) => m.name === module.value)
    node('moduleDetails').hidden = !current
    node('noModules').hidden = !!current
    if (!current) return
    const { name, channels, kind } = current
    const used = data.assignments.filter((a) => a.module === name)
    drawPorts(plan, data, current, used, update)
    const full = channels === used.length
    node('moduleUsage').textContent =
      t(kind) +
      ' · ' +
      t('used', { used: used.length, total: channels }) +
      (full ? ' · ' + t('full') : '')
    const ids = new Map<string, Pick<Assignment, 'id' | 'tag'> | null>()
    const query =
      kind === 'input'
        ? 'plan > fblist > fb'
        : 'plan > swlist > sw:not([type="crossing"]), plan > sglist > sg, plan > colist > co'
    for (const el of plan.querySelectorAll(query)) {
      const id = el.getAttribute('id'),
        tag = el.tagName as Assignment['tag']
      if (!id) continue
      const key = tag + ':' + id
      ids.set(key, ids.has(key) ? null : { id, tag })
    }
    target.replaceChildren(...[...ids].filter(([, v]) => v).map(([key]) => new Option(key, key)))
    channel.max = String(channels)
    const occupied = new Set(used.map((a) => a.channel))
    let free = 1
    while (occupied.has(free)) free++
    channel.value = full ? '' : String(free)
    node('noTargets').hidden = !!target.length
    node('assignRow').hidden = full || !target.length
    node('deleteModule').hidden = !!used.length
    node('deleteModule').onclick = () =>
      update({ ...data, modules: data.modules.filter((m) => m !== current) }, '')
    node('assign').onclick = () => {
      const value = channel.valueAsNumber,
        device = ids.get(target.value)
      if (!device) return
      if (!Number.isInteger(value) || value < 1 || value > channels) {
        alert.textContent = t('badChannel', { max: channels })
        return
      }
      if (
        occupied.has(value) ||
        data.assignments.some((a) => a.id === device.id && a.tag === device.tag)
      ) {
        alert.textContent = t('duplicate')
        return
      }
      update(
        { ...data, assignments: [...data.assignments, { ...device, module: name, channel: value }] },
        name,
      )
    }
    node('assignmentList').replaceChildren(
      ...used
        .sort((a, b) => a.channel - b.channel)
        .map((a) => {
          const row = document.createElement('div'),
            button = document.createElement('button')
          const key = a.tag + ':' + a.id
          row.className = 'row'
          row.textContent = a.channel + ' · ' + key + (ids.get(key) ? '' : ' · ' + t('missingDevice'))
          button.className = 'push'
          button.textContent = t('unassign')
          button.onclick = () =>
            update({ ...data, assignments: data.assignments.filter((v) => v !== a) }, name)
          row.append(button)
          return row
        }),
    )
  }
  node('addModule').onclick = () => {
    const label = name.value.trim(),
      channels = count.valueAsNumber
    if (
      !label ||
      data.modules.some((m) => m.name === label) ||
      !Number.isInteger(channels) ||
      channels < 1 ||
      channels > 4096
    ) {
      alert.textContent = t('badModule')
      return
    }
    update(
      {
        ...data,
        modules: [
          ...data.modules,
          {
            name: label,
            ...(picker.value ? { profile: picker.value } : {}),
            channels,
            kind: kind.value as 'input' | 'output',
          },
        ],
      },
      label,
    )
    name.value = ''
  }
  module.onchange = () => render(module.value)
  render(selectedModule || module.value)
  const dialog = node('hardwareDialog') as HTMLDialogElement
  dialog.showModal()
}
