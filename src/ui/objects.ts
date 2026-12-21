import { ports, vectors } from '../core/network'
import { tableEdges, localEdge, isRoundTable } from '../core/turntable'
import { rect } from '../core/geometry'
import { describeFields } from './help'
import { buildingSize, isLevelCrossing } from '../core/objects'
import { t } from '../i18n'
import { attr } from '../core/geometry'

export function equipmentSymbol(
  e: Element,
  w: number,
  h: number,
  r: number,
  neighbors: Element[] = [],
) {
  const building = buildingSize(e)
  const W = w * 32,
    H = h * 32
  if (building) {
    const [a, b] = building.map((n) => n * 32)
    const roof = attr(e, 'accnr') === '52' ? '#63859a' : '#b9543e'
    return `<g transform="translate(${W / 2} ${H / 2}) rotate(${-90 * r}) translate(${-a / 2} ${-b / 2})"><rect x="2" y="3" width="${a - 4}" height="${b - 5}" rx="4" fill="#28495b"/><path d="M4 ${b - 5}V5H${a - 4}V${b - 5}Z" fill="${roof}"/><path d="M4 5H${a - 4}L${a - 13} ${b / 2}H13Z" fill="#fff" opacity=".22"/><path d="M4 5L13 ${b / 2}L4 ${b - 5}M13 ${b / 2}H${a - 13}L${a - 4} 5M${a - 13} ${b / 2}L${a - 4} ${b - 5}" stroke="#713e36" stroke-width="2" fill="none"/><rect x="8" y="7" width="7" height="8" fill="#23475d" stroke="#ffe2c0"/></g>`
  }
  const pos = Number(attr(e, 'bridgepos')) || 0
  if (attr(e, 'traverser') === 'true') {
    const rows = r % 2 ? w : h
    const y = (Math.max(0, pos) % rows) * 32 + 16
    return `<g transform="translate(${W / 2} ${H / 2}) rotate(${(r % 2) * 90}) translate(-64 ${-16 * rows})"><rect x="2" y="2" rx="6" width="124" height="${rows * 32 - 4}" fill="#deebf0" stroke="#52778a" stroke-width="2"/><path d="M22 5V${rows * 32 - 5}M106 5V${rows * 32 - 5}" stroke="#7497a9" stroke-width="4"/>${Array.from({ length: rows }, (_, i) => `<path d="M0 ${i * 32 + 16}h14m100 0h14" stroke="#23475d" stroke-width="7"/>`).join('')}<rect x="10" y="${y - 11}" width="108" height="22" rx="4" fill="#087868"/><path d="M8 ${y}H120" stroke="#193f55" stroke-width="7"/><path d="M15 ${y}H115" stroke="#bce6df" stroke-dasharray="10 5" stroke-width="2"/></g>`
  }
  const c = W / 2
  const rim = c - Math.min(12, c * 0.15)
  // Follow the incoming tangent of a diagonal curve at the square boundary.
  const bends = new Map<string, number>()
  for (const track of neighbors) {
    if (track.tagName !== 'tk' || attr(track, 'type') !== 'curve') continue
    const ends = ports(track)
    ends.forEach((end, i) => bends.set(end.join(), ends[1 - i][2]))
  }
  // Each side spans a quarter turn. Keep the grid endpoints fixed and put
  // adjacent sockets one equal step apart, including across a corner.
  const sockets = tableEdges(e).map(({ nr, edge, port }) => {
    const x = edge[0] * 16 - c
    const y = edge[1] * 16 - c
    const side = port[2]
    const offset = [y, -x, -y, x][side]
    const degrees = (side - 2) * 90 - (45 * offset) / c
    const [dx, dy] = vectors[side]
    const bend = bends.get([port[0] + dx, port[1] + dy, (side + 2) % 4].join())
    const [bx, by] = bend === undefined ? [0, 0] : vectors[bend]
    return { nr, x, y, degrees, tx: dx + bx, ty: dy + by }
  })
  // Align the bridge with the drawn socket, even when only its opposite is defined.
  const active = sockets.find((s) => s.nr % 48 === pos % 48)
  const opposite = sockets.find((s) => s.nr % 48 === (pos + 24) % 48)
  const bridge = active?.degrees ?? (opposite ? opposite.degrees + 180 : -pos * 7.5 - r * 90)
  const connections = sockets
    .map(({ x, y, degrees, tx, ty }) => {
      const a = (degrees * Math.PI) / 180
      const radial = (radius: number) => `${radius * Math.cos(a)} ${radius * Math.sin(a)}`
      const reach = Math.hypot(x, y) - rim
      const lead = (reach * 0.36) / Math.hypot(tx, ty)
      const path = `M${x} ${y} C${x - tx * lead} ${y - ty * lead} ${radial(rim + reach * 0.36)} ${radial(rim)} L${radial(rim - 6)}`
      return `<g class="tableSocket"><path d="${path}" stroke="#23475d" fill="none" stroke-width="7" stroke-linecap="round"/><circle transform="translate(${radial(rim)})" r="2.4" fill="#33b6a3"/></g>`
    })
    .join('')
  return `<g transform="translate(${c} ${c})"><circle r="${rim}" fill="#e1edf1" stroke="#264b61" stroke-width="3"/><circle r="${rim * 0.76}" fill="none" stroke="#91afbc" stroke-width="2" stroke-dasharray="4 3"/>${connections}<g transform="rotate(${bridge})"><rect x="${1 - rim}" y="-10" width="${2 * rim - 2}" height="20" rx="4" fill="#087868"/><path d="M${-rim} 0H${rim}" stroke="#193f55" stroke-width="7"/><path d="M${4 - rim} 0H${rim - 4}" stroke="#cce9e5" stroke-width="2" stroke-dasharray="9 4"/><circle r="6" fill="#f3bd56" stroke="#23475d" stroke-width="2"/></g></g>`
}

export function statusLamp(x: number, y: number) {
  return `<g transform="translate(${x} ${y})"><rect x="-7" y="-6" rx="3" width="14" height="12" fill="#102c40" stroke="#a5c1ce"/><circle r="3.5" fill="#66dbc5"/></g>`
}
type Options = {
  initial?: string
  options?: string[][]
  min?: number
  max?: number
  optional?: boolean
  child?: { index: number; name: string; key: string }
}
type Field = (key: string, label: string, options?: Options) => HTMLInputElement | HTMLSelectElement
export function objectFields(
  node: Element,
  field: Field,
  group: (title: string) => void,
  choices: (tag: string) => string[][],
) {
  const tag = node.tagName
  const flag = (
    key: 'embeddedfb' | 'embeddedstate' | 'embeddedstateside' | 'virtual' | 'smallsymbol',
  ) =>
    field(key, t(key), {
      initial: attr(node, key) || 'false',
      options:
        key === 'embeddedstateside'
          ? [
              ['false', '−'],
              ['true', '+'],
            ]
          : [
              ['false', t('choice.false')],
              ['true', t('choice.true')],
            ],
    })
  if (tag === 'bk') {
    group(t('blockOptions'))
    flag('embeddedfb')
    flag('embeddedstate')
    flag('embeddedstateside')
    flag('virtual')
    const members = field('slaveblocks', t('slaveblocks'), { optional: true })
    const label = document.createElement('label')
    label.textContent = t('addMember')
    const pick = document.createElement('select')
    pick.dataset.help = 'addMember'
    pick.add(new Option('—', ''))
    for (const block of node.ownerDocument.querySelectorAll('bklist > bk[id]')) {
      if (block !== node && attr(block, 'virtual') !== 'true')
        pick.add(new Option(block.id, block.id))
    }
    pick.onchange = () => {
      const values = members.value
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      if (pick.value && !values.includes(pick.value)) {
        members.value = [...values, pick.value].join(',')
        members.dispatchEvent(new Event('input', { bubbles: true }))
      }
      pick.value = ''
    }
    label.append(pick)
    members.parentElement!.after(label)
  }
  if (tag === 'bk' || tag === 'sb') {
    const ids = new Set(
      [...node.ownerDocument.querySelectorAll('sglist > sg[signal="blockstate"]')].map((e) => e.id),
    )
    field('statesignal', t('blockState'), {
      options: choices('sg').filter(([key]) => !key || ids.has(key)),
      optional: true,
    })
  }
  if (isLevelCrossing(node))
    field('accnr', t('levelCrossing'), { options: ['10', '11', '12'].map((n) => [n, '№ ' + n]) })
  if (buildingSize(node))
    field('accnr', t('building'), {
      options: ['51', '52', '53', '54', '55', '56'].map((n) => [n, '№ ' + n]),
    })
  if (tag !== 'sb' && tag !== 'tt') return
  field('desc', t('ui.description'))
  const stage = tag === 'sb',
    sliding = attr(node, 'traverser') === 'true'
  if (stage) {
    flag('smallsymbol')
    field('fbenterid', t('fbenterid'), { options: choices('fb'), optional: true })
    field('slen', t('slen'), { initial: attr(node, 'slen') || '30', min: 1 })
    field('gap', t('gap'), { initial: attr(node, 'gap') || '5', min: 0 })
  } else {
    if (sliding)
      field('traversersize', t('traversersize'), {
        initial: attr(node, 'traversersize') || '8',
        min: 2,
        max: 12,
      })
    else
      field('symbolsize', t('symbolsize'), {
        initial: attr(node, 'symbolsize') || '5',
        min: 2,
        max: 13,
      })
    field('bridgepos', t('bridgepos'), { initial: attr(node, 'bridgepos') || '0', min: 0, max: 47 })
  }
  const name = stage ? 'section' : 'track'
  const children = [...node.children].filter((c) => c.tagName === name)
  function append(index: number) {
    let expanded = false
    const child = children[index]
    group((child ? '' : '+ ') + t(stage ? 'stageSection' : 'bridgeTrack') + ' ' + (index + 1))
    const part = (
      key:
        | 'sectionId'
        | 'fbid'
        | 'fbidocc'
        | 'len'
        | 'nr'
        | 'posfb'
        | 'bkid'
        | 'gridconx'
        | 'gridcony',
      opts: Options = {},
    ) => {
      const attribute = key === 'sectionId' ? 'id' : key
      const input = field(
        name + index + '_' + attribute,
        key === 'gridconx'
          ? t('tt.gridX')
          : key === 'gridcony'
            ? t('tt.gridY')
            : key === 'len'
              ? t('ui.length')
              : t(key),
        {
          initial: child?.getAttribute(attribute) || '',
          child: { name, index, key: attribute },
          ...opts,
        },
      )
      input.dataset.help = key
      if (!child)
        input.addEventListener('input', () => {
          if (expanded || !input.value) return
          expanded = true
          append(index + 1)
          describeFields(document.getElementById('fields')!)
        })
    }
    if (stage) {
      part('sectionId')
      part('fbid', { options: choices('fb') })
      part('fbidocc', { options: choices('fb') })
      part('len', { min: 0, optional: true })
    } else {
      part('nr', { min: 0, max: 47 })
      part('posfb', { options: choices('fb') })
      part('bkid', { options: choices('bk') })
      if (!sliding) {
        part('gridconx', { min: -1, max: 26, optional: true })
        part('gridcony', { min: -1, max: 26, optional: true })
      }
    }
  }
  for (let i = 0; i <= children.length; i++) append(i)
}

export function updateChild(
  node: Element,
  part: NonNullable<Options['child']>,
  value: string,
  rows: Map<number, Element>,
) {
  const { name, index, key } = part
  let child = rows.get(index) ?? [...node.children].filter((c) => c.tagName === name)[index]
  if (!child) {
    child = node.ownerDocument.createElement(name)
    node.append(child)
    rows.set(index, child)
  }
  if (value) child.setAttribute(key, value)
  else child.removeAttribute(key)
}
export function childError(node: Element) {
  const stage = node.tagName === 'sb',
    key = stage ? 'id' : 'nr'
  const entries = [...node.children].filter((c) => c.tagName === (stage ? 'section' : 'track'))
  const keys = entries.map((c) => c.getAttribute(key)?.trim())
  if (
    keys.some((v) => !v) ||
    new Set(keys.map((k) => (stage ? k : Number(k)))).size !== entries.length ||
    (stage && entries.some((c) => !c.getAttribute('fbid')))
  )
    return t(stage ? 'badSection' : 'badTrack')
  if (isRoundTable(node) && entries.some((e) => !localEdge(e, rect(node)[2])))
    return t('tt.gridInvalid')
  return ''
}
