import { t } from '../i18n'
import { previewAddresses, channelAddress } from '../core/addresses'
import type { Inventory, Module, Assignment } from '../core/project'

export type Write = { node: Element; attributes: Record<string, string> }
export function drawPorts(
  plan: XMLDocument,
  data: Inventory,
  current: Module,
  used: Assignment[],
  update: (next: Inventory, name: string, writes?: Write[]) => void,
) {
  const node = (id: string) => document.getElementById(id)!
  const field = (id: string) => node(id) as HTMLInputElement
  const start = field('rangeStart'),
    bus = field('rangeBus'),
    iid = field('rangeIid'),
    ports = field('portCount')
  const apply = node('applyAddresses') as HTMLButtonElement
  const info = node('portInfo'),
    status = node('rangeStatus'),
    preview = node('addressPreview')
  const range = current.range
  const others = data.modules.filter(
    (m) =>
      m !== current && m.kind === current.kind && m.range && m.range.iid === '' && m.range.bus === 0,
  )
  const first = 1 + Math.max(0, ...others.map((m) => channelAddress(m.range!, m.channels).addr))
  start.value = String(range?.first ?? first)
  bus.value = String(range?.bus ?? 0)
  iid.value = range?.iid ?? ''
  ports.value = String(range?.ports ?? 0)
  node('portCountLabel').hidden = current.kind === 'input'
  node('forgetRange').hidden = !range
  const occupied = new Map(used.map((a) => [a.channel, a]))
  const channel = field('moduleChannel')
  info.textContent = t('portHint')
  const map = node('portMap')
  map.replaceChildren()
  const buttons: HTMLButtonElement[] = []
  for (let i = 1; i <= current.channels; i++) {
    const a = occupied.get(i),
      button = document.createElement('button')
    const label = document.createElement('span'),
      number = document.createElement('strong')
    number.textContent = String(i).padStart(2, '0')
    label.textContent = a?.id ?? t('portFree')
    button.className = a ? 'wired' : ''
    button.title = a ? a.tag + ' · ' + a.id : t('portFree')
    button.append(number, label)
    button.onclick = () => {
      for (const b of buttons) b.setAttribute('aria-pressed', String(b === button))
      if (!a) channel.value = String(i)
      info.textContent = current.name + ' / ' + i + ' → ' + (a ? a.tag + ' · ' + a.id : t('portFree'))
    }
    buttons.push(button)
    map.append(button)
  }
  function change(next: Module, writes: Write[] = []) {
    update(
      { ...data, modules: data.modules.map((m) => (m === current ? next : m)) },
      current.name,
      writes,
    )
  }
  node('forgetRange').onclick = () => {
    const next = { ...current }
    delete next.range
    change(next)
  }
  function draw() {
    const r = {
      first: start.valueAsNumber,
      bus: bus.valueAsNumber,
      iid: iid.value.trim(),
      ports: ports.valueAsNumber,
    }
    preview.textContent = ''
    apply.disabled = true
    try {
      const proposal = previewAddresses(plan, data.modules, current, r, used)
      preview.textContent = proposal.lines.join('\n')
      status.textContent = t('rangeResult', {
        first: r.first,
        last: channelAddress(r, current.channels).text,
        count: proposal.writes.length,
        skipped: proposal.skipped,
      })
      apply.disabled = !proposal.writes.length && JSON.stringify(r) === JSON.stringify(range)
      apply.onclick = () => change({ ...current, range: r }, proposal.writes)
    } catch (error) {
      status.textContent = (error as Error).message
    }
  }
  for (const control of [start, bus, iid, ports]) control.oninput = draw
  draw()
}
