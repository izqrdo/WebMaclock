import { ZIP_PATTERN } from './settings'
export type Place = { label: string; lat: number; lon: number }

function signed24(bytes: DataView, offset: number) {
  const raw = bytes.getUint16(offset) * 256 + bytes.getUint8(offset + 2)
  return raw < 0x800000 ? raw : raw - 0x1000000
}

export function readZip(zip: string, rows: DataView, names: DataView): Place | null {
  if (!ZIP_PATTERN.test(zip) || rows.byteLength % 8 !== 0) return null
  const target = Number(zip.slice(1)), count = rows.byteLength / 8
  let lo = 0, hi = count
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    const offset = mid * 8, key = rows.getUint16(offset)
    if (key < target) lo = mid + 1
    else if (key > target) hi = mid
    else {
      const lat = signed24(rows, offset + 2) / 10000, lon = signed24(rows, offset + 5) / 10000
      if (Math.abs(lat) > 90 || Math.abs(lon) > 180 || names.byteLength < count * 2) return null
      const start = count * 2 + names.getUint16(mid * 2)
      let end = start
      while (end < Math.min(names.byteLength, start + 64) && names.getUint8(end) !== 0) end++
      if (end === start || end >= Math.min(names.byteLength, start + 64)) return null
      const label = new TextDecoder('macintosh').decode(new Uint8Array(names.buffer, names.byteOffset + start, end - start))
      return { label, lat, lon }
    }
  }
  return null
}

export async function lookupZip(zip: string, signal: AbortSignal) {
  if (!ZIP_PATTERN.test(zip)) return null
  const digit = zip[0]
  const bounded = AbortSignal.any([signal, AbortSignal.timeout(12000)])
  const read = async (name: string) => {
    const response = await fetch(`/zipdata/${name}${digit}.bin`, { signal: bounded })
    if (!response.ok) throw Error('ZIP data unavailable')
    return new DataView(await response.arrayBuffer())
  }
  const [rows, names] = await Promise.all([read('zip'), read('label')])
  return readZip(zip, rows, names)
}
