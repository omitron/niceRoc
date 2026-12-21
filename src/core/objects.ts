import { t } from '../i18n'

// Palette keys are local to the editor. Rocrail variants share XML element types.
const presets = {
  outputButton: ['co', { toggleswitch: 'false', showid: 'true', show: 'true' }],
  outputToggle: ['co', { toggleswitch: 'true', showid: 'true', show: 'true' }],
  decoderSymbol: ['dec', { show: 'true' }],
  levelCrossing: ['sw', { type: 'accessory', accnr: '10' }],
  blockState: ['sg', { type: 'light', signal: 'blockstate' }],
  sensorBlock: ['bk', { embeddedfb: 'true' }],
  statusBlock: ['bk', { embeddedstate: 'true', embeddedstateside: 'true' }],
  combinedBlock: ['bk', { embeddedfb: 'true', embeddedstate: 'true', embeddedstateside: 'true' }],
  virtualBlock: ['bk', { virtual: 'true' }],
  stagingBlock: ['sb', {}],
  turntable: ['tt', { traverser: 'false' }],
  traverser: ['tt', { traverser: 'true' }],
  building: ['sw', { type: 'accessory', accnr: '51' }],
} as const
export function objectCatalog() {
  return (Object.keys(presets) as (keyof typeof presets)[]).map((key) => [presets[key][0], key, t(key)])
}

export function setVariant(node: Element, key: string) {
  const tag = node.tagName
  if (tag === 'bk') {
    for (const name of ['virtual', 'embeddedfb', 'embeddedstate', 'embeddedstateside'])
      if (node.hasAttribute(name)) node.removeAttribute(name)
  } else if (tag === 'sg' && node.getAttribute('signal') === 'blockstate') node.removeAttribute('signal')
  else if (tag === 'sw' && node.getAttribute('type') === 'accessory') node.removeAttribute('accnr')
  if (Object.hasOwn(presets, key)) {
    const [, attributes] = presets[key as keyof typeof presets]
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value)
  } else if (key) node.setAttribute('type', key)
}

export function isLevelCrossing(e: Element) {
  return (
    e.tagName === 'sw' &&
    e.getAttribute('type') === 'accessory' &&
    ['10', '11', '12'].includes(e.getAttribute('accnr') ?? '')
  )
}

export function buildingSize(e: Element): [number, number] | undefined {
  if (e.tagName !== 'sw' || e.getAttribute('type') !== 'accessory') return
  switch (e.getAttribute('accnr')) {
    case '51':
      return [4, 2]
    case '52':
      return [4, 1]
    case '53':
      return [2, 2]
    case '54':
      return [3, 2]
    case '55':
      return [1, 1]
    case '56':
      return [2, 2]
  }
}
export function equipmentSize(e: Element, r: number): [number, number] | undefined {
  const building = buildingSize(e)
  if (building) return r % 2 ? [building[1], building[0]] : building
  if (e.tagName !== 'tt') return
  if (e.getAttribute('traverser') === 'true') {
    const rows = Math.max(2, Math.min(12, parseInt(e.getAttribute('traversersize') || '') || 8))
    return r % 2 ? [rows, 4] : [4, rows]
  }
  const n = Math.max(1, Math.min(13, parseInt(e.getAttribute('symbolsize') || '') || 5))
  return [n, n]
}

export function objectIssues(
  node: Element,
  blocks: Set<string>,
  sensors: Set<string>,
  signals: Set<string>,
) {
  const result: string[] = []
  const sensor = (id: string | null) => {
    if (id && !sensors.has(id)) result.push(t('ui.missing.sensor') + id)
  }
  const block = (id: string | null) => {
    if (id && !blocks.has(id)) result.push(t('ui.missing.block') + id)
  }
  const state = node.getAttribute('statesignal')
  if (state && !signals.has(state)) result.push(t('missingSignal', { id: state }))
  if (node.getAttribute('virtual') === 'true') {
    const members = (node.getAttribute('slaveblocks') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (!members.length || members.includes(node.id) || new Set(members).size !== members.length)
      result.push(t('checkMembers'))
    members.forEach(block)
  }
  if (node.tagName === 'sb') {
    const sections = node.querySelectorAll('section')
    if (!sections.length || !node.getAttribute('fbenterid')) result.push(t('stageIncomplete'))
    sensor(node.getAttribute('fbenterid'))
    for (const section of sections) {
      sensor(section.getAttribute('fbid'))
      sensor(section.getAttribute('fbidocc'))
      if (!section.getAttribute('fbid')) result.push(t('stageIncomplete'))
    }
  }
  if (node.tagName === 'tt') {
    if (!node.querySelector('track')) result.push(t('noBridgeTracks'))
    for (const track of node.querySelectorAll('track')) {
      sensor(track.getAttribute('posfb'))
      block(track.getAttribute('bkid'))
    }
  }
  return result
}
