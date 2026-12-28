// The displacement map behind the glass bars: still in the middle, bending inwards at the rim.
import { describe, it, expect } from 'vitest'
import { bends, lensMap } from './glass.ts'

const at = (m, w, x, y) => [...m.slice((y * w + x) * 4, (y * w + x) * 4 + 4)]

describe('lensMap', () => {
  const w = 120, h = 40, m = lensMap(w, h)
  it('leaves the middle of the bar still', () => {
    expect(at(m, w, 60, 20).slice(0, 1)).toEqual([128])
    expect(at(m, w, 60, 20)[2]).toBe(128)
    expect(at(m, w, 60, 20)[3]).toBe(255)
  })
  it('bends the edges, each towards its own side and mirrored', () => {
    const top = at(m, w, 60, 0), bottom = at(m, w, 60, h - 1), left = at(m, w, 0, 20), right = at(m, w, w - 1, 20)
    expect(top[1]).toBeGreaterThan(200)
    expect(bottom[1]).toBeLessThan(56)
    expect(left[0]).toBeGreaterThan(200)
    expect(right[0]).toBeLessThan(56)
  })
})

describe('bends', () => {
  it('knows the engines that draw it', () => {
    expect(bends('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36')).toBe(true)
    expect(bends('Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1')).toBe(false)
    expect(bends('Mozilla/5.0 (X11) Gecko/20100101 Firefox/130.0')).toBe(false)
  })
})
