import { angle, attr, rect } from '../core/geometry'
const escapeText = (s: string) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
export function trackPath(type: string) {
  return type === 'curve' ? 'M0 16L16 32' : 'M0 16H32'
}

// Local coordinates follow the west-facing symbol. North rotates counterclockwise.
function rail(path = 'M0 16H32', inset = 'M8 16H24', color = '#628297') {
  return `<path d="${path}" stroke="#23475d" stroke-width="7" fill="none" stroke-linecap="round"/><path d="${inset}" stroke="${color}" stroke-linecap="round" stroke-width="2.2" fill="none"/>`
}
function signal(state: string | null) {
  const lamps = ['green', 'red', 'yellow']
    .map((name, i) => {
      const color =
        state === name ? ['#4ce9aa', '#ff6262', '#ffca57'][i] : ['#496476', '#496476', '#496476'][i]
      return `<circle cx="${7 + i * 7}" cy="6" r="2.3" fill="${color}"/>`
    })
    .join('')
  return '<path fill="#142f43" d="M2 6L5 2H22L26 6L22 10H5Z M24 5H30V7H24Z M28 2H31V10H28Z"/>' + lamps
}
export function renderSymbol(e: Element, isSelected: boolean) {
  const [x, y, w, h] = rect(e),
    r = angle(e),
    k = e.tagName,
    t = attr(e, 'type') ?? '',
    id = attr(e, 'id') || k,
    state = attr(e, 'state')
  let body = '',
    rot = -r * 90
  const n = 32 * Math.max(w, h)
  if (k === 'tx') {
    rot = 0
    const centered = attr(e, 'center') === 'true',
      font = Math.min(128, Math.max(1, Number(attr(e, 'pointsize')) || 11))
    body = `<text x="${centered ? w * 16 : 3}" text-anchor="${centered ? 'middle' : 'start'}" y="${h * 16 + font * 0.35}" font-size="${font}"  fill="#163d53" font-weight="700">${escapeText(attr(e, 'text') || '')}</text>`
  } else if (k === 'bk') {
    rot = (r % 2) * 90
    const loc = attr(e, 'locid') || '',
      label = id + (loc ? ' ' + loc : '')
    const limit = Math.floor((n - 20) / 6.5)
    const caption = label.length > limit ? label.slice(0, limit - 1) + '…' : label
    body = `<rect x="1" y="4" rx="5" width="${n - 2}" height="24" fill="${loc ? '#ffe2dc' : '#193f55'}" stroke="${loc ? '#d97563' : '#193f55'}"/>
   <text x="${n / 2}" text-anchor="middle" y="20" font-size="11" font-weight="650" fill="${loc ? '#822f26' : 'white'}">${escapeText(caption)}</text>
   <text x="${r >= 2 ? n - 10 : 3}" y="${r >= 2 ? 13 : 25}" fill="${loc ? '#993e33' : '#72ddc7'}" font-size="9" font-weight="bold">+</text>`
  } else if (k === 'sw' && t === 'threeway') {
    body =
      rail('M32 16L16 0', 'M28 12L20 4', state === 'right' ? '#ffbf51' : '#628297') +
      rail('M32 16L16 32', 'M28 20L20 28', state === 'left' ? '#ffbf51' : '#628297') +
      rail('M0 16H32', 'M8 16H24', state === 'straight' ? '#ffbf51' : '#628297')
  } else if (k === 'sw' && ['left', 'right'].includes(t)) {
    const right = t === 'right',
      branch = right ? 'M0 16L16 32' : 'M32 16L16 32'
    body =
      rail('M0 16H32', 'M8 16H24', state === 'straight' ? '#ffbf51' : '#628297') +
      rail(branch, right ? 'M4 20L12 28' : 'M28 20L20 28', state === 'turnout' ? '#ffbf51' : '#628297')
  } else if (k === 'sw' && ['dcrossing', 'crossing'].includes(t)) {
    rot = (r % 2) * 90
    const diagonal = attr(e, 'dir') === 'true' ? 'M16 0L48 32' : 'M16 32L48 0'
    body =
      rail('M0 16H' + n, n === 64 ? 'M8 16H24M40 16H56' : 'M8 16H24') +
      rail(
        n === 64 ? diagonal : 'M16 0V32',
        n === 32
          ? 'M16 7V12M16 20V25'
          : attr(e, 'dir') === 'true'
            ? 'M20 4L26 10M38 22L44 28'
            : 'M20 28L26 22M38 10L44 4',
        state === 'turnout' ? '#ffbf51' : '#628297',
      )
    if (t === 'dcrossing' && n === 64)
      body +=
        '<g transform="' +
        (attr(e, 'dir') === 'true' ? 'translate(64 0) scale(-1 1)' : '') +
        '"><path d="M17 7H24L30 1M47 25H40L34 31" fill="none" stroke="#078472" stroke-width="4"/></g>'
  } else if (k === 'sw' && t === 'accessory' && attr(e, 'accnr') === '10') {
    body =
      '<path d="M6 0H26V32H6Z" fill="#c4d5dd"/><path d="M6 0V32M26 0V32" stroke="#23475d" stroke-width="2"/>' +
      rail()
  } else if (k === 'sg')
    body =
      rail() +
      (t === 'semaphore'
        ? '<path d="M27 12V3" stroke="#193f55" stroke-width="2"/><path d="M27 5H8" stroke="#d34242" stroke-width="4" stroke-linecap="round"/><circle cx="8" cy="5" r="2" fill="white"/>'
        : signal(state))
  else if (k === 'fb')
    body =
      rail() +
      `<circle cx="16" cy="16" r="6" fill="${state === 'true' ? '#ff7564' : '#f6bd55'}" stroke="#714b21" stroke-width="1.4"/>`
  else if (k === 'tk' && t === 'curve') body = rail(trackPath(t), 'M5 21L11 27')
  else if (k === 'tk' && t === 'dir')
    body = rail() + '<path d="M5 16L21 6V26Z" fill="#078472" stroke="white" stroke-linejoin="round"/>'
  else if (k === 'tk' && t === 'buffer')
    body = rail('M0 16H28') + '<path d="M28 7V25" stroke="#23475d" stroke-width="4"/>'
  else if (k === 'tk' && t === 'connector')
    body = rail('M0 16H21', 'M8 16H19') + '<path d="M26 4L19 28M30 4L23 28" stroke="#23475d"/>'
  else if (k === 'tk' && (!t || t === 'straight')) body = rail()
  else {
    rot = 0
    body =
      '<rect x="1" y="1" width="30" height="30" fill="#e4dff5"/><text x="16" y="20" font-size="11" text-anchor="middle">' +
      escapeText(k) +
      '</text>'
  }
  return (
    `<g transform="translate(${x * 32} ${y * 32})"><title>${escapeText(id)}</title><g transform="rotate(${rot} 16 16)">${body}</g>` +
    (isSelected
      ? `<rect width="${w * 32}" height="${h * 32}" fill="#30c6a9" fill-opacity=".26" stroke="#078472"/>`
      : '') +
    '</g>'
  )
}
