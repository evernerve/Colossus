import { describe, expect, it } from 'vitest'
import { cropOf, sideOf, zoneOf } from './body-zone.ts'

describe('where the body map zooms in', () => {
  it('shows the upper body on a push or pull day, the lower on a leg day', () => {
    expect(zoneOf({ chest: 8, triceps: 4 })).toBe('upper')
    expect(zoneOf({ quadriceps: 8, gluteal: 4, calves: 2 })).toBe('lower')
  })
  it('keeps the whole body on a mixed day, and when there is nothing', () => {
    expect(zoneOf({ chest: 6, quadriceps: 6 })).toBe('full')
    expect(zoneOf({})).toBe('full')
    expect(zoneOf(null)).toBe('full')
  })
  it('zooms from four fifths on', () => {
    expect(zoneOf({ chest: 8, quadriceps: 2 })).toBe('upper')
    expect(zoneOf({ chest: 7.9, quadriceps: 2.1 })).toBe('full')
  })
  it('counts the waist for neither', () => {
    expect(zoneOf({ quadriceps: 5, abs: 9, 'lower-back': 4 })).toBe('lower')
    expect(zoneOf({ abs: 9 })).toBe('full')
  })
  it('turns around for back work', () => {
    expect(sideOf({ lats: 6, 'upper-back': 4, biceps: 4 })).toBe('back')
    expect(sideOf({ chest: 6, triceps: 4, 'front-delts': 3 })).toBe('front')
    expect(sideOf({})).toBe('front')
  })
  it('crops inside the view', () => {
    expect(cropOf('718 95 727 1280', 'full')).toEqual([718, 95, 727, 1280])
    expect(cropOf('0 0 100 200', 'upper')).toEqual([0, 0, 100, 100])
    expect(cropOf('0 0 100 200', 'lower').map(Math.round)).toEqual([25, 84, 50, 116])
  })
})
