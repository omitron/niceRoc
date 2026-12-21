import { t } from '../i18n'
type Control = HTMLInputElement | HTMLSelectElement

export function describeFields(root: ParentNode = document) {
  for (const field of root.querySelectorAll<Control>('input,select')) {
    const key = field.dataset.help || field.id
    if (!key) continue
    const description = t(('help.' + key) as Parameters<typeof t>[0])
    if (!description || description === 'help.' + key) continue
    // Keep an accessible description even when the visual tooltip is closed.
    field.setAttribute('aria-description', description)
  }
}

function controlAt(target: EventTarget | null) {
  if (!(target instanceof Element)) return
  const control = target.matches('input,select') ? target : target.closest('label')?.control
  if (control instanceof HTMLInputElement || control instanceof HTMLSelectElement) return control
}

// Keep one tooltip in the current modal layer and outside the form layout.
// Delegation also covers fields created after opening properties or a template.
export function setupFieldHelp() {
  const hint = document.createElement('div')
  hint.className = 'fieldHint'
  hint.setAttribute('role', 'tooltip')
  let pending = 0
  let active: Control | undefined
  function hide() {
    window.clearTimeout(pending)
    active = undefined
    hint.remove()
  }
  function show(field: Control) {
    hide()
    const text = field.getAttribute('aria-description')
    if (
      field.closest('#commandDialog') ||
      !text ||
      !field.isConnected ||
      !field.getClientRects().length
    )
      return
    active = field
    const host = field.closest('dialog') ?? document.body
    hint.textContent = text
    host.append(hint)
    const box = field.getBoundingClientRect()
    const x = Math.max(6, Math.min(innerWidth - hint.offsetWidth - 6, box.left))
    // Keep the confirmation text and both deletion actions visible.
    const above = field.closest('[data-help-above]')
    const y =
      !above && box.bottom + hint.offsetHeight + 12 < innerHeight
        ? box.bottom + 6
        : Math.max(6, (above?.getBoundingClientRect().top ?? box.top) - hint.offsetHeight - 6)
    hint.style.left = x + 'px'
    hint.style.top = y + 'px'
  }
  function immediate(event: Event) {
    const field = controlAt(event.target)
    if (field) show(field)
    else hide()
  }
  document.addEventListener('pointerover', (event) => {
    if (event.pointerType === 'touch' || event.buttons) return
    const field = controlAt(event.target)
    if (!field || field === active || field === controlAt(event.relatedTarget)) return
    hide()
    pending = window.setTimeout(() => {
      // A late scroll event may arrive after the pointer enters a newly
      // revealed field. Check the final hover target before displaying it.
      if (field.matches(':hover') || field.closest('label')?.matches(':hover')) show(field)
    }, 350)
  })
  document.addEventListener('pointerout', (event) => {
    if (event.pointerType === 'touch') return
    const field = controlAt(event.target)
    if (field && field !== controlAt(event.relatedTarget)) hide()
  })
  document.addEventListener('focusin', immediate)
  document.addEventListener('focusout', hide)
  document.addEventListener('pointerdown', immediate, true)
  document.addEventListener(
    'scroll',
    () => {
      if (active) hide()
    },
    true,
  )
  document.addEventListener('close', hide, true)
  window.addEventListener('resize', hide)
  window.addEventListener('blur', hide)
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape' && active) {
        event.preventDefault()
        event.stopPropagation()
      }
      hide()
    },
    true,
  )
}
