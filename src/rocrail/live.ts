export type Snapshot = { time: Date; rows: { kind: string; id: string; state: string; loc: string }[] }
const selector = 'plan > bklist > bk, plan > fblist > fb, plan > swlist > sw, plan > sglist > sg'
const limit = 8 * 1024 * 1024

export function differences(doc: XMLDocument, snapshot: Snapshot) {
  const local = new Set([...doc.querySelectorAll(selector)].map((e) => e.tagName + ':' + e.id))
  const remote = new Set(snapshot.rows.map((e) => e.kind + ':' + e.id))
  let count = 0
  for (const key of remote) if (!local.delete(key)) count++
  return count + local.size
}

export async function readSnapshot(address: string, signal: AbortSignal): Promise<Snapshot> {
  const base = new URL(address || location.origin)
  if (
    !['http:', 'https:'].includes(base.protocol) ||
    base.username ||
    base.password ||
    base.pathname !== '/' ||
    base.search ||
    base.hash
  )
    throw Error()
  const url = new URL(address ? '/plan.xml?niceRoc' : '/plan.xml', base)
  const response = await fetch(url, {
    signal,
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  })
  if (!response.ok || !response.body || Number(response.headers.get('content-length')) > limit)
    throw Error()
  const reader = response.body.getReader(),
    decoder = new TextDecoder('utf-8', { fatal: true })
  let text = '',
    size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      throw Error()
    }
    text += decoder.decode(value, { stream: true })
  }
  text += decoder.decode()
  if (/<!DOCTYPE/i.test(text)) throw Error()
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.documentElement.tagName !== 'plan' || doc.querySelector('parsererror')) throw Error()
  return {
    time: new Date(),
    rows: [...doc.querySelectorAll(selector)].map((e) => ({
      kind: e.tagName,
      id: e.id,
      state: e.getAttribute('state') || '—',
      loc: e.getAttribute('locid') || '',
    })),
  }
}
