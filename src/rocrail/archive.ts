import { t } from '../i18n'

type Field = [width: 2 | 4, value: number]

// Store each plan.xml in its own workspace folder. Uncompressed ZIP keeps
// the offline editor dependency-free and avoids multiple browser downloads.
export function levelArchive(files: Array<{ filename: string; data: string }>) {
  return storedZip(
    files.map(({ filename, data }) => ({ filename: filename.slice(0, -4) + '/plan.xml', data })),
  )
}

export function storedZip(files: Array<{ filename: string; data: string }>) {
  const encoder = new TextEncoder(),
    parts = [],
    directory = []
  let offset = 0,
    dirSize = 0
  function record(size: number, ...fields: Field[]) {
    const bytes = new Uint8Array(size),
      view = new DataView(bytes.buffer)
    let p = 0
    for (const [width, n] of fields) {
      if (width === 4) view.setUint32(p, n, true)
      else view.setUint16(p, n, true)
      p += width
    }
    return bytes
  }
  const table = Uint32Array.from({ length: 256 }, (_, c) => {
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0)
    return c
  })
  for (const { filename, data } of files) {
    const path = encoder.encode(filename),
      body = encoder.encode(data)
    let crc = -1
    for (const byte of body) crc = (crc >>> 8) ^ table[(crc ^ byte) & 255]
    const common: Field[] = [
      [2, 20],
      [2, 0x800],
      [2, 0],
      [2, 0],
      [2, 33],
      [4, ~crc],
      [4, body.length],
      [4, body.length],
      [2, path.length],
      [2, 0],
    ]
    parts.push(record(30, [4, 0x04034b50], ...common), path, body)
    directory.push(
      record(46, [4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]),
      path,
    )
    offset += 30 + path.length + body.length
    dirSize += 46 + path.length
  }
  if (files.length >= 65535 || offset + dirSize >= 2 ** 32) throw Error(t('archiveLimit'))
  const end = record(
    22,
    [4, 0x06054b50],
    [2, 0],
    [2, 0],
    [2, files.length],
    [2, files.length],
    [4, dirSize],
    [4, offset],
    [2, 0],
  )
  return new Blob([...parts, ...directory, end], { type: 'application/zip' })
}
