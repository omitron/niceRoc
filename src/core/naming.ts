import { t } from '../i18n'
import type { Inventory } from './project'

export const tags = ['bk', 'fb', 'sw', 'sg', 'tk'] as const
export type Tag = (typeof tags)[number]
export const defaults = {
  enabled: false,
  area: 'SB1',
  bk: '{area}-{track:02}-{section}',
  fb: '{block}-RM{number:02}',
  sw: '{area}-W{number:02}',
  sg: '{block}-SG{side}',
  tk: '{area}-G{number:03}',
}
export type Naming = typeof defaults
const valid = /^[\p{L}\p{N}_-]+$/u
export function checkNaming(r: Naming) {
  if (
    !r ||
    typeof r.enabled !== 'boolean' ||
    typeof r.area !== 'string' ||
    !valid.test(r.area) ||
    r.area.length > 48
  )
    throw Error(t('badPattern'))
  for (const tag of tags) {
    const pattern = r[tag]
    if (typeof pattern !== 'string' || pattern.length > 96) throw Error(t('badPattern'))
    const rest = pattern.replace(
      /\{(area|block|section|side|(?:number|track)(?::0[1-6])?)\}/g,
      (_, token: string) => {
        if (
          token === 'area' ||
          (token === 'block' && ['sg', 'fb'].includes(tag)) ||
          (token === 'side' && tag === 'sg') ||
          (token === 'section' && tag === 'bk') ||
          token.split(':')[0] === (tag === 'bk' ? 'track' : 'number')
        )
          return 'X'
        return '?'
      },
    )
    if (
      !valid.test(rest) ||
      (!(tag === 'bk' ? /\{track(:0[1-6])?\}/ : /\{number(:0[1-6])?\}/).test(pattern) &&
        !(tag === 'sg' && pattern.includes('{side}')))
    )
      throw Error(t('badPattern') + ' · ' + tag)
  }
}
export function formatName(r: Naming, tag: Tag, n: number, block = r.area, section = '', side = 'P') {
  const pattern = section ? r[tag] : r[tag].replace(/^\{section\}[-_]?|[-_]?\{section\}/g, '')
  return pattern.replace(
    /\{(area|block|section|side|number|track)(?::0(\d))?\}/g,
    (_, key: string, width: string) => {
      switch (key) {
        case 'block':
          return block
        case 'area':
          return r.area
        case 'section':
          return section
        case 'side':
          return side
        default:
          return String(n).padStart(Number(width) || 1, '0')
      }
    },
  )
}
export function reserveMetadata(used: Set<string>, hardware: Inventory) {
  for (const item of [
    ...hardware.assignments,
    ...(hardware.sections ?? []),
    ...(hardware.dimensions ?? []),
  ])
    used.add(item.id)
  return used
}
export function nextName(r: Naming, tag: Tag, used: Set<string>, block?: string, side = 'P', start = 1) {
  for (let n = start; ; n++) {
    if (tag === 'bk') n = freeTrack(r, used, n)
    let id = formatName(r, tag, n, block, '', side)
    if (tag === 'sg' && !r.sg.includes('{number') && n > 1) id += '-' + n
    if (!used.has(id)) {
      used.add(id)
      return id
    }
  }
}

// Reserve one track number for a whole row, including optional sections.
export function freeTrack(r: Naming, used: Set<string>, start: number) {
  let track = start
  while (['', 'A', 'B'].some((section) => used.has(formatName(r, 'bk', track, undefined, section))))
    track++
  return track
}
