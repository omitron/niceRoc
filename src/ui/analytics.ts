import { t } from '../i18n'

// Only the official Pages editor may report visits, even when the same
// standalone file is served from a local web server or a fork.
const site = 'https://omitron.github.io'
const path = '/niceRoc/'
const endpoint = 'https://omitron.goatcounter.com/count'
const preference = 'niceRoc.disableStatistics'

function referringSite() {
  try {
    const url = new URL(document.referrer)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return ''
    if (
      url.origin === site ||
      !url.hostname.includes('.') ||
      /[\d]$|\.(local|internal|lan|home|localhost)$/.test(url.hostname)
    )
      return ''
    return url.hostname
  } catch {
    return ''
  }
}

export function setupStatistics() {
  if (location.origin !== site || ![path, path + 'index.html'].includes(location.pathname)) return
  const privacy = document.getElementById('privacy')!
  const dialog = document.getElementById('privacyDialog') as HTMLDialogElement
  const button = document.getElementById('statisticsToggle') as HTMLButtonElement
  const blocked =
    navigator.doNotTrack === '1' ||
    ('globalPrivacyControl' in navigator && navigator.globalPrivacyControl === true)
  let disabled = true
  let unavailable = false
  try {
    disabled = localStorage.getItem(preference) === '1'
  } catch {
    unavailable = true
  }
  function update() {
    button.disabled = blocked || unavailable
    button.textContent = t(
      blocked || unavailable ? 'statisticsBlocked' : disabled ? 'statisticsEnable' : 'statisticsDisable',
    )
  }
  privacy.hidden = false
  privacy.onclick = () => {
    update()
    dialog.showModal()
  }
  button.onclick = () => {
    try {
      if (disabled) localStorage.removeItem(preference)
      else localStorage.setItem(preference, '1')
      disabled = !disabled
    } catch {
      unavailable = true
    }
    update()
  }

  if (disabled || blocked || unavailable || navigator.onLine === false) return
  // No external scripts, editor state, full URLs or browser credentials.
  const url = new URL(endpoint)
  url.searchParams.set('p', path)
  url.searchParams.set('t', 'niceRoc')
  const ref = referringSite()
  if (ref) url.searchParams.set('r', ref)
  void fetch(url, {
    mode: 'no-cors',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
  }).catch(() => {}) // A blocked counter must not affect the editor.
}
