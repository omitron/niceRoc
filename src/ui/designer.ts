import { describeFields } from './help'
import { distribute, moveBoundary, type Pin } from '../core/design'
import type { Inventory, Assignment } from '../core/project'
import type { BlockSpec } from '../core/library'
import { t } from '../i18n'

type Row = {
  role: string
  length: HTMLInputElement
  device: HTMLSelectElement
  channel: HTMLInputElement
  segment: HTMLElement
  handle?: HTMLButtonElement
}
const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
const button = (id: string) => el(id) as HTMLButtonElement
const number = (help: string) => {
  const field = document.createElement('input')
  field.type = 'number'
  field.min = '1'
  field.dataset.help = help
  return field
}
export function designer(saved: BlockSpec | undefined, hardware: Inventory, refresh: () => void) {
  const total = input('blockLength'),
    span = input('blockSpan'),
    main = input('mainSensor'),
    clearance = input('clearance'),
    braking = input('braking')
  const track = el('zoneTrack'),
    rows = el('zoneRows'),
    stops = el('zoneStops')
  const inputs = hardware.modules.filter((m) => m.kind === 'input')
  let middle = saved ? saved.detection.length - 2 : Number(rows.dataset.middle || 1)
  if (saved) {
    clearance.value = String(saved.clearance ?? 0)
    braking.value = String(saved.braking ?? 0)
  }
  const detection = () =>
    [
      input('entrySensor').checked,
      ...Array(main.checked ? middle : 1).fill(main.checked),
      input('exitSensor').checked,
    ] as boolean[]
  let controls: Row[] = []
  const values = () => controls.map((row) => row.length.valueAsNumber)
  const count = () => detection().filter(Boolean).length
  function setLengths(lengths: number[]) {
    controls.forEach((row, i) => {
      row.length.value = String(lengths[i] ?? '')
      row.length.disabled = !total.valueAsNumber
    })
  }
  function adjust(index: number, at: number) {
    setLengths(moveBoundary(values(), index, at))
    refresh()
  }
  function handle(index: number) {
    const grip = document.createElement('button')
    grip.type = 'button'
    grip.className = 'zoneHandle'
    grip.setAttribute('role', 'slider')
    grip.title = t('dragZone', { n: index + 1 })
    grip.setAttribute('aria-label', grip.title)
    let drag: { id: number; original: number[]; x: number; at: number } | undefined
    grip.onpointerdown = (e) => {
      if (drag || e.button !== 0) return
      grip.setPointerCapture(e.pointerId)
      drag = {
        id: e.pointerId,
        original: values(),
        x: e.clientX,
        at: Number(grip.getAttribute('aria-valuenow')),
      }
    }
    grip.onpointermove = (e) => {
      if (drag && e.pointerId === drag.id)
        adjust(index, drag.at + ((e.clientX - drag.x) * total.valueAsNumber) / track.clientWidth)
    }
    grip.onpointerup = (e) => {
      if (e.pointerId === drag?.id) drag = undefined
    }
    grip.onpointercancel = grip.onlostpointercapture = (e) => {
      if (drag && e.pointerId === drag.id) {
        setLengths(drag.original)
        drag = undefined
        refresh()
      }
    }
    grip.onkeydown = (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        adjust(
          index,
          Number(grip.getAttribute('aria-valuenow')) +
            (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 10 : 1),
        )
      }
    }
    return grip
  }
  function rebuild(lengths = distribute(total.valueAsNumber, count())) {
    rows.dataset.middle = String(middle)
    button('lessZone').disabled = !main.checked
    button('moreZone').disabled = main.checked && middle >= 10
    const names = [
      t('entry'),
      ...Array.from(
        { length: main.checked ? middle : 1 },
        (_, i) => t('mainSection') + (middle > 1 ? ' ' + (i + 1) : ''),
      ),
      t('exit'),
    ]
    const on = detection()
    rows.replaceChildren()
    track.replaceChildren()
    controls = names
      .map((name, i) => ({ name, role: i === names.length - 1 ? 'exit' : String(i) }))
      .filter((_, i) => on[i])
      .map(({ name, role }, i) => {
        const line = document.createElement('div'),
          label = document.createElement('strong')
        label.textContent = i + 1 + ' · ' + name
        const length = number('zoneLength'),
          device = document.createElement('select'),
          channel = number('zoneChannel')
        device.dataset.help = 'zoneDevice'
        device.add(new Option(t('inheritModule'), ''))
        inputs.forEach((m, j) => device.add(new Option(m.name, String(j + 1))))
        device.add(new Option(t('unassigned'), '-1'))
        channel.placeholder = t('ui.automatic')
        const prior = controls.find((row) => row.role === role)
        if (prior) {
          device.value = prior.device.value
          channel.value = prior.channel.value
        }
        const segment = document.createElement('div')
        segment.className = 'zoneSegment'
        segment.textContent = String(i + 1)
        track.append(segment)
        const grip = i === count() - 1 ? undefined : handle(i)
        if (grip) track.append(grip)
        line.append(label)
        for (const [field, title] of [
          [length, t('ui.length')],
          [device, t('module')],
          [channel, t('channel')],
        ] as const) {
          const wrap = document.createElement('label')
          wrap.textContent = title
          field.setAttribute('aria-label', name + ' · ' + title)
          wrap.append(field)
          line.append(wrap)
        }
        rows.append(line)
        return { role, length, device, channel, segment, handle: grip }
      })
    setLengths(lengths)
    describeFields(rows)
  }
  function reset() {
    if (main.checked) span.value = String(Math.max(middle + 6, span.valueAsNumber || 7))
    rebuild()
    refresh()
  }
  button('moreZone').onclick = () => {
    if (main.checked) middle++
    else {
      main.checked = true
      middle = 1
    }
    reset()
  }
  button('lessZone').onclick = () => {
    if (middle > 1) middle--
    else main.checked = false
    reset()
  }
  for (const k of ['entrySensor', 'mainSensor', 'exitSensor']) input(k).oninput = reset
  total.oninput = () => setLengths(distribute(total.valueAsNumber, count()))
  button('splitZones').onclick = () => {
    setLengths(distribute(total.valueAsNumber, count()))
    refresh()
  }
  const old = [...rows.querySelectorAll<HTMLInputElement>('[data-help=zoneLength]')].map(
    (e) => e.valueAsNumber,
  )
  rebuild(
    saved?.lengths ?? (!saved && old.length === count() && old.every(Number.isFinite) ? old : undefined),
  )
  function draw() {
    const n = total.valueAsNumber,
      lengths = values(),
      sum = lengths.reduce((a, b) => a + b, 0)
    const valid = n > 0 && n === sum && lengths.every((v) => Number.isSafeInteger(v) && v > 0)
    const mode = el('blockSettings').querySelector<HTMLSelectElement>('[name=mapping]')!.value
    const fallback = (el('blockModule') as HTMLSelectElement).value
    let pos = 0
    controls.forEach(({ segment, handle, device, channel }, i) => {
      const length = lengths[i]
      segment.style.width = (valid ? (100 * length) / n : 100 / count()) + '%'
      segment.title = valid ? String(length) : ''
      channel.disabled = device.value === '-1' || (!device.value && !fallback)
      if (handle) {
        handle.hidden = !valid
        if (valid) {
          handle.style.left = (100 * (pos + length)) / n + '%'
          handle.setAttribute('aria-valuemin', String(pos + 1))
          handle.setAttribute('aria-valuemax', String(pos + length + lengths[i + 1] - 1))
          handle.setAttribute('aria-valuenow', String(pos + length))
        }
      }
      pos += length
    })
    stops.replaceChildren()
    if (valid && count() >= 2 && mode !== 'links') {
      for (const reverse of mode === 'both' ? [false, true] : [false]) {
        const at = reverse ? lengths[0] : n - lengths[lengths.length - 1]
        const brake = Math.max(0, braking.valueAsNumber || 0)
        const band = document.createElement('div')
        band.className = 'brakeBand'
        band.style.left = (100 * Math.max(0, reverse ? at : at - brake)) / n + '%'
        band.style.width = (100 * Math.min(reverse ? n - at : at, brake)) / n + '%'
        band.style.top = reverse ? '24px' : '0'
        const stop = document.createElement('b')
        stop.textContent = reverse ? '┃ ←' : '→ ┃'
        stop.style.left = (100 * at) / n + '%'
        stop.style.top = band.style.top
        stop.className = reverse ? 'back' : 'ahead'
        stops.append(band, stop)
      }
    }
    stops.hidden = !stops.childElementCount
    const max = n - clearance.valueAsNumber
    el('designReadout').textContent =
      n > 0
        ? t('zoneStats', { sum: Number.isFinite(sum) ? sum : '—', total: n, max: max > 0 ? max : '—' }) +
          (stops.hidden ? '' : ' · ' + t('stopKey'))
        : t('setLength')
    button('splitZones').disabled = !n || !count()
  }
  function spec() {
    draw()
    return {
      detection: detection(),
      ...(total.valueAsNumber > 0 && count() ? { lengths: values() } : {}),
      clearance: clearance.valueAsNumber,
      braking: braking.valueAsNumber,
    }
  }
  function pins(): Pin[] {
    return controls.map(({ device, channel }) => ({
      module: device.value
        ? (inputs[Number(device.value) - 1]?.name ?? '')
        : (el('blockModule') as HTMLSelectElement).value,
      ...(!channel.disabled && (channel.value || channel.validity.badInput)
        ? { channel: channel.valueAsNumber }
        : {}),
    }))
  }
  function assigned(assignments: Assignment[], ids: string[]) {
    controls.forEach(({ channel }, i) => {
      const a = assignments.find((a) => a.id === ids[i])
      channel.placeholder = a ? String(a.channel) : t('ui.automatic')
    })
  }
  return { spec, pins, assigned }
}
