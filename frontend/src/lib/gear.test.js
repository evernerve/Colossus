import { describe, expect, it } from 'vitest'
import { SLEEVE, STACK, bellHeight, gearKind, plateShapes, stackPlates } from './gear.ts'

const load = (...plates) => ({ kind: 'pairs', barOnly: false, perSide: 0, plates, missing: 0 })

describe('the drawing over the big numbers', () => {
  it('picks the bar, the plates, the dumbbell, the stack or the body', () => {
    expect(gearKind('barbell', 'pairs', true)).toBe('bar')
    expect(gearKind('leverage machine', 'pairs', false)).toBe('plates')
    expect(gearKind('dumbbell', 'none', false)).toBe('dumbbell')
    expect(gearKind('cable', 'none', false)).toBe('stack')
    expect(gearKind('body weight', 'single', false)).toBe('body')
    expect(gearKind(undefined, 'none', false)).toBe('body')
  })
  it('sets the plates side by side from the collar, bigger ones higher', () => {
    const s = plateShapes(load(20, 5, 2.5))
    expect(s).toHaveLength(3)
    expect(s.map(p => p.h)).toEqual([126, 70, 56])
    expect(s[0].x).toBeLessThan(s[1].x)
    expect(s.map(p => p.big)).toEqual([true, false, false])
  })
  it('squeezes a long row onto the sleeve', () => {
    const s = plateShapes(load(25, 25, 25, 25, 25, 20))
    expect(s.at(-1).x).toBeLessThanOrEqual(SLEEVE + 0.001)
  })
  it('reads pounds as pounds', () => {
    expect(Math.round(plateShapes(load(45), 'lb')[0].h)).toBe(126)
    expect(stackPlates(100, 'lb')).toBe(5)
  })
  it('draws nothing where nothing is loaded', () => {
    expect(plateShapes(null)).toEqual([])
    expect(stackPlates(0)).toBe(0)
    expect(stackPlates(900)).toBe(STACK)
    expect(bellHeight(0)).toBe(50)
    expect(bellHeight(500)).toBe(110)
  })
})
