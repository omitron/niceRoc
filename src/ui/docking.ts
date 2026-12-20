type Dock = 'left' | 'right' | 'top' | 'bottom' | 'float'
type Layout = { dock: Dock; x: number; y: number }
const clamp = (value: number) => Math.max(0, Math.min(1, value))

function readLayout(storageKey: string, initial: Dock): Layout {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (
      saved &&
      ['left', 'right', 'top', 'bottom', 'float'].includes(saved.dock) &&
      Number.isFinite(saved.x) &&
      Number.isFinite(saved.y)
    ) {
      return { dock: saved.dock, x: clamp(saved.x), y: clamp(saved.y) }
    }
  } catch {}
  return { dock: initial, x: initial === 'left' ? 0.5 : 0.85, y: 0.5 }
}

function edgeAt(x: number, y: number, width: number, height: number): Dock {
  const distance = Math.min(x, width - x, y, height - y)
  if (distance > 18) return 'float'
  if (distance === x) return 'left'
  if (distance === width - x) return 'right'
  return distance === y ? 'top' : 'bottom'
}

export function setupDocking(relayout: (change: () => void) => void, work = false) {
  const storageKey = work ? 'niceRoc.tools.layout.1' : 'niceRoc.library.layout.1'
  const initial = work ? 'right' : 'left'
  const space = document.getElementById(work ? 'workArea' : 'workspace')!
  const panel = document.getElementById(work ? 'workPanel' : 'libraryPanel')!
  const grip = document.getElementById(work ? 'workGrip' : 'panelGrip')!
  const menu = document.getElementById(work ? 'workDock' : 'panelDock') as HTMLSelectElement
  const preview = document.getElementById(work ? 'workPreview' : 'dockPreview')!
  function focusPanel() {
    for (const other of document.querySelectorAll('.frontPanel')) other.classList.remove('frontPanel')
    panel.classList.add('frontPanel')
  }
  panel.addEventListener('pointerdown', focusPanel, true)
  panel.addEventListener('focusin', focusPanel)
  let layout = readLayout(storageKey, initial)
  let drag: {
    id: number
    startX: number
    startY: number
    offsetX: number
    offsetY: number
    active: boolean
  } | null = null

  // Fractions of the available travel keep the whole panel inside the workspace
  // when the viewport, toolbars or language change its dimensions.
  function position(x: number, y: number) {
    panel.style.setProperty('--panel-x', x * 100 + '%')
    panel.style.setProperty('--panel-y', y * 100 + '%')
  }
  function apply(next: Layout, save = true) {
    layout = next
    menu.value = next.dock
    position(next.x, next.y)
    relayout(() => {
      space.dataset.dock = next.dock
    })
    if (save)
      try {
        localStorage.setItem(storageKey, JSON.stringify(next))
      } catch {}
  }
  apply(layout, false)
  menu.onchange = () => apply({ ...layout, dock: menu.value as Dock })
  grip.onpointerdown = (event) => {
    if (event.button !== 0 || drag) return
    const box = panel.getBoundingClientRect()
    drag = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - box.left,
      offsetY: event.clientY - box.top,
      active: false,
    }
    grip.setPointerCapture(event.pointerId)
  }
  function move(event: PointerEvent) {
    if (!drag || drag.id !== event.pointerId) return
    if (!drag.active) {
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 5) return
      drag.active = true
      relayout(() => {
        space.dataset.dock = 'float'
      })
      drag.offsetX = Math.min(drag.offsetX, panel.offsetWidth / 2)
    }
    const box = space.getBoundingClientRect()
    const x = event.clientX - box.left,
      y = event.clientY - box.top
    const px = clamp((x - drag.offsetX) / Math.max(1, box.width - panel.offsetWidth))
    const py = clamp((y - drag.offsetY) / Math.max(1, box.height - panel.offsetHeight))
    position(px, py)
    const edge = edgeAt(x, y, box.width, box.height)
    preview.hidden = edge === 'float'
    preview.dataset.edge = edge
    return { dock: edge, x: px, y: py }
  }
  function finish(next?: Layout) {
    if (!drag) return
    const { active, id } = drag
    drag = null
    preview.hidden = true
    if (grip.hasPointerCapture(id)) grip.releasePointerCapture(id)
    if (active) apply(next ?? layout, !!next)
  }
  grip.onpointermove = move
  grip.onpointerup = (event) => {
    if (event.pointerId === drag?.id) finish(move(event))
  }
  grip.onlostpointercapture = grip.onpointercancel = (event) => {
    if (event.pointerId === drag?.id) finish()
  }
  window.addEventListener('blur', () => finish())
  window.addEventListener(
    'keydown',
    (event) => {
      if (drag && event.key === 'Escape') {
        event.preventDefault()
        event.stopImmediatePropagation()
        finish()
      }
    },
    true,
  )
  grip.onclick = (event) => {
    if (event.detail === 0) apply({ ...layout, dock: layout.dock === 'float' ? initial : 'float' })
  }
  grip.onkeydown = (event) => {
    const delta: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }
    const step = delta[event.key]
    if (!step) return
    event.preventDefault()
    event.stopPropagation()
    apply({ dock: 'float', x: clamp(layout.x + step[0] * 0.05), y: clamp(layout.y + step[1] * 0.05) })
  }
}
