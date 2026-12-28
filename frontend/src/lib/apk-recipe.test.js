// The recipe a Colossus release carries (scripts/android/apk-recipe.mjs): with the data of the files
// it lists, it has to add up to the APK again. The phone's side is ApkPatchTest.java.
import { gunzipSync } from 'node:zlib'
import { expect, it } from 'vitest'
import { MAGIC, partsOf, recipeOf } from '../../../scripts/android/apk-recipe.mjs'
import { zipStore } from './zip.js'

it('is the APK without the files the phone has or fetches', async () => {
  const blob = await zipStore([
    { name: 'a.txt', blob: new Blob([new TextEncoder().encode('one one one')]) },
    { name: 'empty', blob: new Blob([new Uint8Array(0)]) },
    { name: 'dir/b.bin', blob: new Blob([new Uint8Array(3000).fill(7)]) },
  ])
  const apk = Buffer.from(await blob.arrayBuffer())
  const parts = partsOf(apk)
  expect(parts.map(p => p.size)).toEqual([11, 0, 3000])
  expect(apk.subarray(parts[0].at, parts[0].at + 11).toString()).toBe('one one one')

  const r = gunzipSync(recipeOf(apk))
  let o = 2 + r.readUInt16BE(0)
  expect(r.toString('latin1', 2, o)).toBe(MAGIC)
  expect(Number(r.readBigInt64BE(o))).toBe(apk.length)
  expect(r.readInt32BE(o + 8)).toBe(3)
  o += 12
  const out = Buffer.alloc(apk.length)
  let at = 0, rest = o + 3 * 12
  for (let i = 0; i < 3; i++, o += 12) {
    const from = r.readUInt32BE(o), size = r.readUInt32BE(o + 4)
    rest += r.copy(out, at, rest, rest + from - at)
    apk.copy(out, from, from, from + size)
    at = from + size
  }
  rest += r.copy(out, at, rest)
  expect(rest).toBe(r.length)
  expect(out.equals(apk)).toBe(true)
})
