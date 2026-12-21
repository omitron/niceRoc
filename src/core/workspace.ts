import { attr, rect, overlap } from './geometry'
import { connectorPairs, isConnector } from './network'
import { blockGroups, configureNode, checkSettings, type BlockSettings } from './blockSettings'
import { t } from '../i18n'

export const types = [
  'bk',
  'fb',
  'sw',
  'sg',
  'tk',
  'co',
  'dec',
  'st',
  'ac',
  'vr',
  'link',
  'location',
  'sc',
  'tx',
  'sb',
  'tt',
]
export const drawing = new Set(['bk', 'fb', 'sw', 'sg', 'tk', 'co', 'dec', 'tx', 'sb', 'tt'])
export const fields: Record<string, string> = {
  bk: 'len smallsymbol embeddedfb fbplusid fbminid embeddedstate embeddedstateside statesignal signal signalR wsignal wsignalR allowbbt freeblockonenter freeblockonenterplus freeblockonentermin freeblockonenterroute centertrain gomanual',
  fb: 'blockid timer activelow curve resetwc showid',
  sw: 'type dir blockid fbR fbG actdelay staticuse showid',
  sg: 'type blockid signal aspects usepatterns asswitch manualreset showid',
  co: 'toggleswitch showid svgtype operable blockid routeids value valueoff',
  dec: 'identifier nodename manu catnr type protver iodef image docu',
  tk: 'type tknr blockid routeids',
  tx: 'text cx cy pointsize bold transparent',
  st: 'bka bkaside bkb bkbside bkc speed speedpercent maxkmh preferred manual minlen maxlen class placing commuter nocommuter swappost speedWait countcars reduceV',
  ac: 'type oid cmd param async doublequote timed hour min sec timer',
  vr: 'text value',
  link: 'src dst usage allowfollowup maxfollowup',
  location: 'blocks minocc fifo',
  sc: 'trainid group class timeframe timeprocessing cycles maxdelay weekdays scaction',
  fbevent: 'id action from byroute use_timer2 endpuls',
  swcmd: 'id type cmd lock check protect reduceV atfree mode',
  actionctrl: 'id state lcid auto manual duration timer reset allconditions atcmd atevt',
  actioncond: 'type id state mustbetrue',
  cvbyte: 'nr valuestr desc',
  accessoryctrl: 'active interval delay lockroutes freeblocks invert automode',
  color: 'red green blue brightness saturation',
  incl: 'id',
  excl: 'id',
  scentry:
    'block location ahour aminute hour minute minwait regularstop swap blockenterside blockexitside text remark',
}
export const device: Record<string, string> = {
  fb: 'addr',
  dec: 'addr subaddr',
  co: 'addr port gate inv delay accessory',
  ac: 'addr port',
  sw: 'addr1 port1 gate1 inv addr2 port2 gate2 inv2 delay accessory',
  sg: 'addr1 addr2 addr3 addr4 port1 port2 port3 port4 gate1 gate2 gate3 gate4 inv delay accessory',
}
const extraFields: Record<string, string> = {
  bk: 'allowaccessoncars allowsearchsecondnext allowsecondnext check2in noreduceonexit polarisation randomrate reservedeventsmin reservedeventsplus selectable showlocoimage tdlinkblocks timerevents train transferEnterSide transferExcludeOcc',
  fb: 'direction operable threshold',
  sw: 'ctcflip1 ctcflip2 frogaccessory frogprot operable sod subtype swtype value1 value2',
  sg:
    'aspectnames bri dim greennr nr operable rednr sod waittime whitenr yellownr ' +
    Array.from({ length: 10 }, (_, i) => 'a' + (i + 1) + 'nr').join(' '),
  st: 'allowsecondnext crossingblocksignals includeconditions reduceaspect showid speedShunt speedpercentShunt speedpercentWait usestack',
  co: 'showbri squarewavewidth',
  tx: 'display inputlistsort rotate slidermax',
  location: 'maxocc_commuter maxocc_other maxoccmin maxoccplus scheduletablepublish',
}
export function groups(tag: string) {
  const parts: Record<string, string> = { general: 'id desc ' + (fields[tag] || '') }
  if (drawing.has(tag) || tag === 'st') parts.position = tag === 'st' ? 'x y' : 'show x y z ori'
  if (device[tag])
    parts.hardware = 'iid bus prot ' + (tag === 'dec' || tag === 'ac' ? '' : 'decid ') + device[tag]
  if (tag === 'bk')
    for (const [name, settings] of Object.entries(blockGroups))
      parts[name] = Object.keys(settings).join(' ')
  if (extraFields[tag]) parts.expert = extraFields[tag]
  return parts
}
export const children: Record<string, string> = {
  bk: 'fbevent actionctrl incl excl',
  fb: 'actionctrl',
  sw: 'actionctrl accessoryctrl',
  sg: 'actionctrl',
  co: 'color actionctrl',
  dec: 'cvbyte',
  st: 'swcmd incl excl actionctrl',
  sc: 'scentry actionctrl',
  scentry: 'actionctrl',
  actionctrl: 'actioncond',
  vr: 'actionctrl',
}
export const flags = new Set(
  'active invert automode allowaccessoncars allowsearchsecondnext allowsecondnext check2in noreduceonexit polarisation reservedeventsmin reservedeventsplus selectable showlocoimage tdlinkblocks timerevents transferEnterSide transferExcludeOcc direction ctcflip1 ctcflip2 frogaccessory sod crossingblocksignals includeconditions usestack showbri inputlistsort rotate scheduletablepublish smallsymbol embeddedstateside allowbbt freeblockonenter freeblockonenterplus freeblockonentermin freeblockonenterroute centertrain gomanual dir actdelay staticuse asswitch manualreset curve resetwc swappost nocommuter atcmd atevt mustbetrue bold transparent show toggleswitch operable inv inv2 accessory activelow manual bkaside bkbside protect check lock reduceV atfree use_timer2 endpuls async doublequote timed auto reset allconditions regularstop swap embeddedfb embeddedstate allowfollowup fifo showid'.split(
    ' ',
  ),
)
export const numbers = new Set(
  'preferred interval saturation maxoccplus maxoccmin randomrate threshold squarewavewidth x y z bus tknr nr subaddr svgtype maxkmh maxlen minlen len speedpercent timer duration delay hour minute ahour aminute min sec red green blue brightness minocc maxfollowup minwait cycles maxdelay timeframe weekdays aspects'.split(
    ' ',
  ),
)
export function limit(key: string) {
  if (['cx', 'cy', 'pointsize'].includes(key)) return 128
  if (['red', 'green', 'blue'].includes(key)) return 255
  if (['hour', 'ahour'].includes(key)) return 23
  if (['minute', 'aminute', 'min', 'sec'].includes(key)) return 59
  if (key === 'speedpercent') return 100
  if (numbers.has(key) || /^(addr|port|gate)\d*$/.test(key)) return 2147483647
}
export function list(doc: XMLDocument, tag: string) {
  return [...doc.querySelectorAll('plan > ' + tag + 'list > ' + tag)]
}
export function appendObject(e: Element) {
  const doc = e.ownerDocument,
    name = e.tagName + 'list'
  let group = doc.querySelector('plan > ' + name)
  if (!group) {
    group = doc.createElement(name)
    doc.documentElement.append(group)
  }
  group.append(e)
}
export function setValue(e: Element, key: string, value: string) {
  if (value === '') e.removeAttribute(key)
  else e.setAttribute(key, value)
}
export function freshNode(doc: XMLDocument, tag: string, level: number) {
  const node = doc.createElement(tag)
  if (drawing.has(tag)) {
    node.setAttribute('show', ['fb', 'dec'].includes(tag) ? 'false' : 'true')
    node.setAttribute('z', String(level))
    node.setAttribute('x', '0')
    node.setAttribute('y', '0')
  }
  const defaults: Record<string, Record<string, string>> = {
    st: { show: 'false', x: '0', y: '0', bkaside: 'false', bkbside: 'true' },
    swcmd: { type: 'sw', cmd: 'straight', lock: 'true' },
    fbevent: { action: 'enter', from: 'all', byroute: 'all' },
    co: { toggleswitch: 'false', showid: 'true' },
    tk: { type: 'straight' },
    sw: { type: 'left' },
    sg: { type: 'light' },
    ac: { type: 'ext' },
    scentry: { regularstop: 'true' },
    actionctrl: { auto: 'true', manual: 'true' },
  }
  for (const [key, value] of Object.entries(defaults[tag] ?? {})) node.setAttribute(key, value)
  return node
}
export function sensorPair(bk: Element, ids: string[]) {
  const nodes = ids.map((id) => {
    const fb = freshNode(bk.ownerDocument, 'fb', Number(attr(bk, 'z')))
    fb.id = id
    fb.setAttribute('blockid', bk.id)
    return fb
  })
  const len = attr(bk, 'len')
  configureNode(bk, Number(len), {}, 'both', ids)
  if (len === null) bk.removeAttribute('len')
  bk.setAttribute('embeddedfb', 'true')
  bk.setAttribute('fbplusid', ids[0])
  bk.setAttribute('fbminid', ids[1])
  return nodes
}
export function target(e: Element, key: string): string | undefined {
  const tag = e.tagName
  if (key === 'id') {
    if (tag === 'actioncond' && types.includes(attr(e, 'type') || '')) return attr(e, 'type')!
    if (tag === 'swcmd') return ['sw', 'sg', 'co'].find((k) => k === attr(e, 'type')) ?? 'sw'
    return ({ fbevent: 'fb', actionctrl: 'ac', incl: 'lc', excl: 'lc' } as Record<string, string>)[
      tag
    ]
  }
  if (key === 'oid' && tag === 'ac' && types.includes(attr(e, 'type') || ''))
    return attr(e, 'type')!
  if (key === 'signal' && tag !== 'bk') return
  return (
    {
      bka: 'bk',
      bkb: 'bk',
      block: 'bk',
      blockid: 'bk',
      from: 'bk',
      byroute: 'st',
      statesignal: 'sg',
      signal: 'sg',
      signalR: 'sg',
      wsignal: 'sg',
      wsignalR: 'sg',
      decid: 'dec',
      location: 'location',
      fbR: 'fb',
      fbG: 'fb',
      fbplusid: 'fb',
      fbminid: 'fb',
      blocks: 'bk',
      dst: 'bk',
      src: 'bk',
      routeids: 'st',
      bkc: 'bk',
      scaction: 'sc',
    } as Record<string, string>
  )[key]
}
export const multiple = new Set(['blocks', 'dst', 'bkc', 'routeids'])
export function validation(node: Element, original: Element | undefined, visible: Element[]) {
  const tag = node.tagName
  if (
    /[,;|\r\n]/.test(node.id) ||
    !node.id.trim() ||
    list(node.ownerDocument, tag).some((el) => el !== original && el.id === node.id)
  )
    return t('obj.invalid')
  if (
    tag === 'bk' &&
    attr(node, 'fbplusid') &&
    attr(node, 'fbplusid') === attr(node, 'fbminid') &&
    (!original || ['fbplusid', 'fbminid'].some((k) => attr(original, k) !== attr(node, k)))
  )
    return t('obj.duplicate')
  if (tag === 'bk') {
    const values: BlockSettings = {}
    for (const key of Object.keys(blockGroups.dwell) as (keyof BlockSettings)[])
      if (node.hasAttribute(key)) values[key] = attr(node, key)!
    if (node.hasAttribute('minlen')) values.minlen = attr(node, 'minlen')!
    if (
      !original ||
      [...Object.keys(blockGroups.dwell), 'minlen', 'len'].some(
        (k) => attr(original, k) !== attr(node, k),
      )
    ) {
      try {
        checkSettings(values, Number(attr(node, 'len')))
      } catch {
        return t('obj.blockRules')
      }
    }
  }
  if (
    tag === 'tx' &&
    ['cx', 'cy'].some((key) => node.hasAttribute(key) && Number(attr(node, key)) < 1)
  )
    return t('obj.collision')
  if (drawing.has(tag) && attr(node, 'show') !== 'false') {
    const changed =
      !original ||
      ['x', 'y', 'z', 'show', 'ori', 'smallsymbol', 'cx', 'cy', 'type'].some(
        (k) => attr(original, k) !== attr(node, k),
      )
    if (
      changed &&
      (!node.hasAttribute('x') ||
        !node.hasAttribute('y') ||
        visible.some(
          (e) =>
            e !== original &&
            Number(attr(e, 'z')) === Number(attr(node, 'z')) &&
            overlap(rect(e), rect(node)),
        ))
    )
      return t('obj.collision')
  }
  if (
    isConnector(node) &&
    attr(node, 'tknr') &&
    Number(attr(node, 'tknr')) >= 20 &&
    visible.filter(
      (e) =>
        e !== original && isConnector(e) && Number(attr(e, 'tknr')) === Number(attr(node, 'tknr')),
    ).length > 1
  )
    return t('pairError', { n: Number(attr(node, 'tknr')) })
  if (tag === 'st' && (!attr(node, 'bka') || !attr(node, 'bkb')))
    return t('obj.bad', { field: 'A / B' })
  for (const child of node.querySelectorAll('swcmd,fbevent,actionctrl,incl,excl,scentry')) {
    if (
      child.tagName === 'scentry'
        ? !(attr(child, 'block') || attr(child, 'location'))
        : !child.id.trim()
    )
      return t('obj.bad', { field: child.tagName })
  }
  return ''
}
export function projectIssues(
  doc: XMLDocument,
  visible: Element[],
  report: (node: Element, message: string, info?: boolean) => void,
) {
  for (const [n, pair] of connectorPairs(visible))
    if (!Number.isSafeInteger(n) || n < 20 || pair.length !== 2)
      for (const node of pair) report(node, t('pairError', { n: n || '—' }))
  const ids = new Map(types.map((tag) => [tag, new Set(list(doc, tag).map((e) => e.id))]))
  for (const tag of types)
    for (const e of list(doc, tag)) {
      for (const node of [
        e,
        ...e.querySelectorAll('actionctrl,actioncond,swcmd,fbevent,scentry'),
      ]) {
        for (const key of (fields[node.tagName] || '').split(' ')) {
          if (
            (node.tagName === 'st' && ['bka', 'bkb'].includes(key)) ||
            (node.tagName === 'fbevent' && key === 'id') ||
            key === 'blockid' ||
            (node.tagName === 'swcmd' && key === 'id' && ['sw', null].includes(attr(node, 'type')))
          )
            continue
          const kind = target(node, key),
            value = attr(node, key)
          if (!value || !kind || !ids.has(kind)) continue
          for (const id of (multiple.has(key) ? value.split(',') : [value])
            .map((s) => s.trim())
            .filter(Boolean)) {
            if ((key === 'from' || key === 'byroute') && ['all', 'all-reverse'].includes(id))
              continue
            if (kind === 'bk' && ids.get('sb')!.has(id)) continue
            if (!ids.get(kind)!.has(id)) report(e, t('obj.dep', { field: key, id }), true)
          }
        }
      }
    }
}
export function availablePair(nodes: Element[], a: Element, b: Element) {
  const used = connectorPairs(nodes.filter((n) => n !== a && n !== b))
  let number = 20
  while (used.has(number)) number++
  return String(number)
}

// Compare complete definitions without depending on XML attribute ordering or indentation.
export function comparePlans(doc: XMLDocument, ref: XMLDocument) {
  const result: {
    id: string
    status: 'extra' | 'missing' | 'changed' | 'match'
    keys: string[]
  }[] = []
  function signature(e: Element): string {
    return JSON.stringify([
      [...e.attributes].map((a) => [a.name, a.value]).sort(),
      [...e.childNodes]
        .map((n) =>
          n.nodeType === 1
            ? signature(n as Element)
            : n.nodeType === 3
              ? n.textContent?.trim()
              : '',
        )
        .filter(Boolean),
    ])
  }
  for (const tag of types) {
    const index = (d: XMLDocument) => {
      const map = new Map<string, Element>()
      for (const e of list(d, tag)) {
        let id = e.id
        while (map.has(id)) id += '*'
        map.set(id, e)
      }
      return map
    }
    const a = index(doc),
      b = index(ref)
    for (const id of new Set([...a.keys(), ...b.keys()])) {
      const left = a.get(id),
        right = b.get(id)
      const keys: string[] = []
      if (left && right) {
        for (const key of new Set([...left.getAttributeNames(), ...right.getAttributeNames()]))
          if (attr(left, key) !== attr(right, key)) keys.push(key)
        for (const name of new Set([...left.children, ...right.children].map((c) => c.tagName))) {
          const childrenOf = (node: Element) =>
            [...node.children]
              .filter((c) => c.tagName === name)
              .map(signature)
              .join()
          if (childrenOf(left) !== childrenOf(right)) keys.push(name)
        }
      }
      result.push({
        id: tag + ' ' + id,
        status: !left
          ? 'missing'
          : !right
            ? 'extra'
            : signature(left) === signature(right)
              ? 'match'
              : 'changed',
        keys,
      })
    }
  }
  return result
}
