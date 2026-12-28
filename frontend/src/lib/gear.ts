// What the drawing over the big numbers shows (components/Gear.jsx): the bar with the very plates the
// row loads, the dumbbell, the machine's stack with its pin, or the muscles where nothing is lifted.
import type { RowLoad } from '../types/library.ts'

export type GearKind = 'bar' | 'plates' | 'dumbbell' | 'stack' | 'body'
export type PlateShape = { x: number; w: number; h: number; big: boolean }

const STACK_EQ = new Set(['cable', 'leverage machine', 'assisted'])
/** The room a sleeve has for plates, from the collar outwards, in the drawing's units. */
export const SLEEVE = 86
/** Plates in the machine's stack. */
export const STACK = 9

/** Which drawing fits: by the bar and the plates first (they may be the person's own choice), then the equipment. */
export function gearKind(eq: string | undefined, loadKind: string, bar: boolean): GearKind {
  if (bar) return 'bar'
  if (loadKind === 'pairs') return 'plates'
  if (eq === 'dumbbell') return 'dumbbell'
  return eq && STACK_EQ.has(eq) ? 'stack' : 'body'
}

// A plate's height and thickness by its weight in kg, as they look on a rack: 20 and 25 share a height.
const SIZES: [number, number, number][] = [[1.25, 44, 6], [2.5, 56, 8], [5, 70, 10], [10, 94, 12], [15, 110, 15], [20, 126, 18], [25, 126, 20]]
const between = (kg: number, k: 1 | 2): number => {
  let [prev] = SIZES as [[number, number, number]]
  for (const next of SIZES) {
    if (kg <= next[0]) return next === prev ? next[k] : prev[k] + (next[k] - prev[k]) * (Math.max(kg, prev[0]) - prev[0]) / (next[0] - prev[0])
    prev = next
  }
  return prev[k]
}

/** One side's plates, heaviest at the collar. A long row of them is squeezed onto the sleeve. */
export function plateShapes(load: RowLoad | null | undefined, unit?: string): PlateShape[] {
  const kg = (load?.plates || []).map(w => unit === 'lb' ? w / 2.2046 : w)
  const thick = (w: number): number => between(w, 2) + 1
  const all = kg.reduce((sum, w) => sum + thick(w), 0)
  const k = all > SLEEVE ? SLEEVE / all : 1
  let x = 0
  return kg.map(w => {
    const wide = thick(w) * k
    x += wide
    return { x, w: wide - Math.min(1, k), h: between(w, 1), big: w >= 9 }
  })
}

/** How many plates of the stack move with this weight: about 9 kg each, one at least once there is a weight. */
export const stackPlates = (weight: unknown, unit?: string): number => {
  const w = Number(weight) || 0
  return w > 0 ? Math.max(1, Math.min(STACK, Math.round((unit === 'lb' ? w / 2.2046 : w) / 9))) : 0
}

/** The height of a dumbbell's head by its weight. */
export const bellHeight = (weight: unknown, unit?: string): number => {
  const w = Math.max(0, Number(weight) || 0)
  return 50 + Math.min(60, (unit === 'lb' ? w / 2.2046 : w) * 1.5)
}
