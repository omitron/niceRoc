import { t } from '../i18n'

// Only reusable configuration belongs here. Never copy occupancy or live commands.
const flag = ['true', 'false']
export const blockGroups = {
  operation: {
    type: ['none', 'local', 'ice', 'shunting', 'goods'],
    manual: flag,
    terminalstation: flag,
    allowchgdir: flag,
    electrified: flag,
    commuter: ['yes', 'no', 'only'],
    minlen: 2147483647,
    maxweight: 2147483647,
  },
  dwell: {
    wait: flag,
    waitmode: ['none', 'fixed', 'random', 'loc', 'stop'],
    waittime: 2147483647,
    minwaittime: 2147483647,
    maxwaittime: 2147483647,
    waitside: ['0', '1', '2', '3'],
    waittimeMin: 2147483647,
    minwaittimeMin: 2147483647,
    maxwaittimeMin: 2147483647,
    departdelay: 2147483647,
  },
  velocity: {
    maxkmh: 2147483647,
    speed: ['min', 'mid', 'cruise', 'max', 'percent'],
    speedpercent: 100,
    stopspeed: ['min', 'mid', 'percent'],
    stopspeedpercent: 100,
    exitspeed: ['min', 'mid', 'cruise', 'max', 'percent'],
    exitspeedpercent: 100,
  },
  timing: { evttimer: 2147483647, evttimer2: 2147483647 },
}
export const settings = {
  ...blockGroups.operation,
  ...blockGroups.dwell,
  ...blockGroups.velocity,
  ...blockGroups.timing,
}
export type BlockKey = keyof typeof settings
// Defaults describe the wrapper. An empty field leaves the XML attribute absent.
export const blockDefaults: Record<BlockKey, string> = {
  type: 'none',
  manual: 'false',
  terminalstation: 'false',
  allowchgdir: 'true',
  electrified: 'false',
  commuter: 'yes',
  minlen: '0',
  maxweight: '0',
  wait: 'true',
  waitmode: 'none',
  waittime: '10',
  minwaittime: '1',
  maxwaittime: '30',
  waitside: '0',
  waittimeMin: '10',
  minwaittimeMin: '1',
  maxwaittimeMin: '30',
  departdelay: '0',
  maxkmh: '0',
  speed: 'cruise',
  speedpercent: '80',
  stopspeed: 'mid',
  stopspeedpercent: '80',
  exitspeed: 'cruise',
  exitspeedpercent: '80',
  evttimer: '0',
  evttimer2: '0',
}
export type BlockSettings = Partial<Record<BlockKey, string>>
export const mappingModes = ['links', 'forward', 'both'] as const
export type Mapping = (typeof mappingModes)[number]
export function checkSettings(values: BlockSettings, length: number) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) throw Error(t('templateInvalid'))
  for (const [key, value] of Object.entries(values)) {
    if (!Object.hasOwn(settings, key)) throw Error(t('libraryInvalid'))
    const rule = settings[key as BlockKey]
    if (
      typeof value !== 'string' ||
      (typeof rule === 'number' ? !/^\d+$/.test(value) || Number(value) > rule : !rule.includes(value))
    )
      throw Error(t('blockSettingInvalid', { field: t(('bk.' + key) as Parameters<typeof t>[0]) }))
  }
  if (length > 0 && Number(values.minlen) > length) throw Error(t('minimumConflict'))
  for (const [min, max] of [
    [values.minwaittime, values.maxwaittime],
    [values.minwaittimeMin, values.maxwaittimeMin],
  ])
    if (Number(min ?? 1) > Number(max ?? 30)) throw Error(t('waitConflict'))
}
export function configureNode(
  node: Element,
  length: number,
  values: BlockSettings = {},
  mapping: Mapping = 'links',
  sensors: string[] = [],
) {
  node.setAttribute('len', String(length))
  for (const [key, value] of Object.entries(values)) node.setAttribute(key, value)
  if (mapping === 'links') return
  for (const reverse of mapping === 'both' ? [false, true] : [false]) {
    const from = reverse ? 'all-reverse' : 'all'
    for (const action of ['enter', 'in']) {
      const event = node.ownerDocument.createElement('fbevent')
      const entry = (action === 'enter') !== reverse
      event.id = (entry ? sensors[0] : sensors.at(-1)) ?? node.id + (entry ? '-entry' : '-exit')
      event.setAttribute('action', action)
      event.setAttribute('from', from)
      event.setAttribute('byroute', from)
      node.append(event)
    }
  }
}
