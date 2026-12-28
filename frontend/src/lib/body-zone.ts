// Which part of the body a map zooms in on, and which side it shows: the upper or the lower body when
// at least four fifths of the work is there, else all of it. The waist counts for neither, since abs
// close a leg day as often as a push day.
import type { MuscleWeights } from '../types/library.ts'

export type BodyZone = 'upper' | 'lower' | 'full'
const LOWER = new Set(['gluteal', 'quadriceps', 'hamstring', 'adductors', 'hip-flexors', 'calves', 'tibialis'])
const WAIST = new Set(['abs', 'obliques', 'lower-back'])
const FRONT = new Set(['chest', 'front-delts', 'side-delts', 'biceps', 'serratus', 'abs', 'obliques', 'quadriceps', 'adductors', 'hip-flexors', 'tibialis'])
const BACK = new Set(['lats', 'upper-back', 'trapezius', 'rear-delts', 'triceps', 'lower-back', 'gluteal', 'hamstring', 'calves'])
export const ZOOM_AT = 0.8

const sumOf = (load: MuscleWeights | null | undefined, pick: (m: string) => boolean): number =>
  Object.entries(load || {}).reduce((n, [m, v]) => n + (pick(m) && Number(v) > 0 ? Number(v) : 0), 0)

/** 'upper', 'lower', or 'full' for a mixed day and for nothing at all. */
export function zoneOf(load: MuscleWeights | null | undefined): BodyZone {
  const lower = sumOf(load, m => LOWER.has(m))
  const upper = sumOf(load, m => !LOWER.has(m) && !WAIST.has(m))
  const all = lower + upper
  if (!(all > 0)) return 'full'
  return upper / all >= ZOOM_AT - 1e-9 ? 'upper' : lower / all >= ZOOM_AT - 1e-9 ? 'lower' : 'full'
}

/** The side that shows more of the work. The front, unless the back clearly has more. */
export const sideOf = (load: MuscleWeights | null | undefined): 'front' | 'back' =>
  (sumOf(load, m => BACK.has(m)) > sumOf(load, m => FRONT.has(m)) * 1.15 ? 'back' : 'front')

/** The part of a view (`vb` "x y w h", lib/body-geometry.js) a zone shows, in the same units. */
export function cropOf(vb: string, zone: BodyZone): [number, number, number, number] {
  const [x, y, w, h] = vb.split(/[\s,]+/).map(Number) as [number, number, number, number]
  if (zone === 'upper') return [x, y, w, h * 0.5]
  if (zone === 'lower') return [x + w * 0.25, y + h * 0.42, w * 0.5, h * 0.58]
  return [x, y, w, h]
}
