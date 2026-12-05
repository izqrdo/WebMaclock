import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { lookupZip, readZip } from '../../src/lib/zip'

function view(file: string) {
  const bytes = Uint8Array.from(readFileSync(`public/zipdata/${file}.bin`))
  return new DataView(bytes.buffer)
}

it('ZIP corpus includes leading zeros, exact coordinates, labels and no result for unknown ZIP', async () => {
  expect(readZip('00901', view('zip0'), view('label0'))).toEqual({ label: 'San Juan, PR', lat: 18.4663, lon: -66.1057 })
  expect(readZip('33154', view('zip3'), view('label3'))).toMatchObject({ label: 'Miami Beach, FL' })
  expect(readZip('72641', view('zip7'), view('label7'))).toMatchObject({ label: 'Jasper, AR' })
  expect(readZip('00000', view('zip0'), view('label0'))).toBeNull()
  expect(readZip('00901', view('zip0'), new DataView(new ArrayBuffer(0)))).toBeNull()
  await expect(lookupZip('９０９０１', new AbortController().signal)).resolves.toBeNull()
})
