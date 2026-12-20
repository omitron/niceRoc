import { t } from '../i18n'
import { readSnapshot, differences, type Snapshot } from '../rocrail/live'

export function monitor(plan: () => XMLDocument) {
  const input = document.querySelector<HTMLInputElement>('#liveUrl')!,
    button = document.querySelector<HTMLButtonElement>('#liveConnect')!,
    status = document.getElementById('liveStatus')!,
    list = document.getElementById('liveRows')!
  let timer = 0,
    controller: AbortController | undefined,
    snapshot: Snapshot | undefined,
    failed = false
  function render() {
    const state = document.getElementById('connectionState')!
    state.textContent = controller ? t('monitorActive') : 'Offline'
    state.classList.toggle('connected', !!controller)
    input.disabled = !!controller
    button.textContent = t(controller ? 'liveStop' : 'liveStart')
    if (!snapshot) {
      list.replaceChildren()
      status.textContent = failed ? t('liveFailed') : controller ? t('liveBusy') : ''
      return
    }
    status.textContent = t('liveSummary', {
      time: snapshot.time.toLocaleTimeString(),
      count: snapshot.rows.length,
      different: differences(plan(), snapshot),
    })
    const rows = snapshot.rows.map((r) => {
      const row = document.createElement('li')
      row.textContent =
        r.kind + ' · ' + r.id + ' · ' + r.state + (r.loc ? ' · ' + t('liveOccupied') + ' ' + r.loc : '')
      return row
    })
    list.replaceChildren(...rows)
  }
  function stop(error = false) {
    window.clearTimeout(timer)
    controller?.abort()
    controller = undefined
    failed = error
    snapshot = undefined
    render()
  }
  async function poll() {
    const active = new AbortController()
    controller = active
    if (!snapshot) render()
    const timeout = window.setTimeout(() => active.abort(), 8000)
    try {
      const next = await readSnapshot(input.value.trim(), active.signal)
      if (controller !== active) return
      snapshot = next
      render()
      timer = window.setTimeout(poll, 5000)
    } catch {
      if (controller === active) stop(true)
    } finally {
      window.clearTimeout(timeout)
    }
  }
  button.onclick = () => {
    if (controller) stop()
    else {
      failed = false
      void poll()
    }
  }
  window.addEventListener('pagehide', () => stop())
  return { render, stop }
}
