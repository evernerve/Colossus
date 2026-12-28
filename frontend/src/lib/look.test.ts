import { describe, expect, it } from 'vitest'
import { LOOK_DEFAULT, lookAttrs, lookOf, setLook } from './look.ts'

describe('the layout options', () => {
  it('start with the defaults and keep only what was changed', () => {
    const S: any = {}
    expect(lookOf(S)).toEqual(LOOK_DEFAULT)
    setLook(S, 'corners', 'round')
    setLook(S, 'boxes', false)
    expect(S.look).toEqual({ corners: 'round', boxes: false })
    expect(lookOf(S)).toEqual({ ...LOOK_DEFAULT, corners: 'round', boxes: false })
    expect(lookAttrs(S)['data-corners']).toBe('round')
    expect(lookAttrs(S)['data-boxes']).toBe('off')
  })
  it('ignore a value they do not know', () => {
    expect(lookOf({ look: { corners: 'wavy', bar: 'yes', other: 1 } })).toEqual(LOOK_DEFAULT)
    expect(lookOf({ look: 'x' })).toEqual(LOOK_DEFAULT)
  })
  it('leave Compact without a picture when animations are hidden, until it is chosen', () => {
    expect(lookOf({ gifSize: 'off' }).pic).toBe('off')
    expect(lookOf({ gifSize: 'off', look: { pic: 'large' } }).pic).toBe('large')
  })
  it('keep the spacing of a workout within what still works for a finger', () => {
    expect(lookOf({ look: { wkSpace: 140 } }).wkSpace).toBe(140)
    expect(lookOf({ look: { wkSpace: 9999 } }).wkSpace).toBe(250)
    expect(lookOf({ look: { wkSpace: 'wide' } }).wkSpace).toBe(100)
    expect(lookAttrs({})['data-wk-space']).toBe(null)
    expect(lookAttrs({ look: { wkSpace: 0 } })['data-wk-space']).toBe('own')
  })
  it('turn the glass off', () => {
    expect(lookAttrs({})['data-glass']).toBe(null)
    expect(lookAttrs({ look: { glass: false } })['data-glass']).toBe('off')
  })
})
