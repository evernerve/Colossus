#!/usr/bin/env node
// The recipe that lets an installed Colossus update by downloading only what changed:
//
//   node scripts/android/apk-recipe.mjs out/Colossus-3.apk        writes out/Colossus-3.apk.recipe
//
// It says where the data of each file sits in the APK (offset, size, CRC-32) and carries every byte in
// between: zip headers, padding, the signature, the directory. The phone copies the files it already
// has, fetches the others from the APK itself by range, and ends up with the same bytes
// (frontend/android/app/src/updater/java/.../ApkPatch.java, docs/COLOSSUS_UPDATES.md).
import fs from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'

export const MAGIC = 'colossus-recipe-1'

/** [{ at, size, crc }] of an APK's files, in the order they lie in it. */
export function partsOf(apk) {
  const end = apk.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]))
  if (end < 0) throw new Error('not an APK')
  const parts = []
  for (let p = apk.readUInt32LE(end + 16), i = 0, n = apk.readUInt16LE(end + 10); i < n; i++) {
    if (apk.readUInt32LE(p) !== 0x02014b50) throw new Error('not an APK')
    const local = apk.readUInt32LE(p + 42)
    parts.push({ at: local + 30 + apk.readUInt16LE(local + 26) + apk.readUInt16LE(local + 28), size: apk.readUInt32LE(p + 20), crc: apk.readUInt32LE(p + 16) })
    p += 46 + apk.readUInt16LE(p + 28) + apk.readUInt16LE(p + 30) + apk.readUInt16LE(p + 32)
  }
  return parts.sort((a, b) => a.at - b.at || a.size - b.size)
}

export function recipeOf(apk) {
  const parts = partsOf(apk)
  const head = Buffer.alloc(2 + MAGIC.length + 8 + 4 + parts.length * 12)
  let o = head.writeUInt16BE(MAGIC.length)
  o += head.write(MAGIC, o, 'latin1')
  o = head.writeBigInt64BE(BigInt(apk.length), o)
  o = head.writeInt32BE(parts.length, o)
  const between = []
  let at = 0
  for (const p of parts) {
    if (p.at < at) throw new Error('two files of the APK overlap')
    o = head.writeUInt32BE(p.at, o)
    o = head.writeUInt32BE(p.size, o)
    o = head.writeUInt32BE(p.crc, o)
    between.push(apk.subarray(at, p.at))
    at = p.at + p.size
  }
  return gzipSync(Buffer.concat([head, ...between, apk.subarray(at)]), { level: 9 })
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.argv[2]
  if (!file) { console.error('usage: apk-recipe.mjs <apk>'); process.exit(1) }
  const recipe = recipeOf(fs.readFileSync(file))
  fs.writeFileSync(file + '.recipe', recipe)
  console.log(`${path.basename(file)}.recipe: ${(recipe.length / 1e6).toFixed(2)} MB`)
}
