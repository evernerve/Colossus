// @vitest-environment happy-dom
// A sideways swipe between the tabs: when it is one, where it leads, and what it leaves alone.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installTabSwipe, swipeAxis, swipeGoes } from './tab-swipe.ts'

describe('swipeAxis', () => {
  it('waits, then takes only what is clearly sideways', () => {
    expect(swipeAxis(6, 3)).toBe(null)
    expect(swipeAxis(30, 8)).toBe('x')
    expect(swipeAxis(-30, 28)).toBe('y')
    expect(swipeAxis(4, 40)).toBe('y')
  })
})

describe('swipeGoes', () => {
  it('turns when dragged far or flicked, and stays otherwise', () => {
    expect(swipeGoes(-150, 0, 390)).toBe(1)
    expect(swipeGoes(150, 0, 390)).toBe(-1)
    expect(swipeGoes(-60, 0, 390)).toBe(0)
    expect(swipeGoes(-60, -0.8, 390)).toBe(1)
    expect(swipeGoes(-10, -2, 390)).toBe(0)
  })
  it('stays when flicked back at the end, and mirrors in right-to-left languages', () => {
    expect(swipeGoes(-150, 0.9, 390)).toBe(0)
    expect(swipeGoes(150, 0, 390, true)).toBe(1)
  })
})

describe('installTabSwipe', () => {
  let stop: () => void
  const taps = vi.fn()
  beforeEach(() => {
    taps.mockClear()
    document.body.innerHTML = `<div id="app"><div class="page"><div class="page-in"><div class="tab-hdr"><h1>History</h1></div>
      <p id="text">x</p><div data-swipe-ignore><b id="row">r</b></div><input id="slider" type="range"></div></div></div>
      <nav id="tabbar"><button>Profile</button><button class="on">History</button><button>Workout</button></nav>`
    for (const b of document.querySelectorAll('#tabbar button')) b.addEventListener('click', () => taps(b.textContent))
    stop = installTabSwipe()
  })
  afterEach(() => { stop(); document.body.innerHTML = '' })

  const touch = (type: string, el: Element, x: number, y: number) => {
    const e = new Event(type, { bubbles: true })
    Object.defineProperty(e, 'touches', { value: type === 'touchend' ? [] : [{ clientX: x, clientY: y }] })
    el.dispatchEvent(e)
  }
  const swipe = (id: string, dx: number, dy = 0) => {
    const el = document.getElementById(id)!
    touch('touchstart', el, 300, 400)
    for (let i = 1; i <= 8; i++) touch('touchmove', el, 300 + dx * i / 8, 400 + dy * i / 8)
    touch('touchend', el, 0, 0)
  }

  it('presses the tab on either side', () => {
    swipe('text', -innerWidth * 0.6)
    expect(taps).toHaveBeenLastCalledWith('Workout')
    swipe('text', innerWidth * 0.6)
    expect(taps).toHaveBeenLastCalledWith('Profile')
  })
  it('leaves scrolling, rows with a swipe of their own and sliders alone', () => {
    swipe('text', -40, -300)
    swipe('row', -innerWidth * 0.6)
    swipe('slider', -innerWidth * 0.6)
    expect(taps).not.toHaveBeenCalled()
  })
  it('leaves no timer or guard behind when it is taken away', () => {
    vi.useFakeTimers()
    swipe('text', -innerWidth * 0.6)
    stop()
    expect(vi.getTimerCount()).toBe(0)
    vi.useRealTimers()
  })
  it('does nothing past the last tab, behind a sheet, or on a page inside a tab', () => {
    const tabs = document.querySelectorAll('#tabbar button')
    tabs[1]!.classList.remove('on'); tabs[2]!.classList.add('on')
    swipe('text', -innerWidth * 0.6)
    expect(document.querySelector<HTMLElement>('.page')!.style.transform).toBe('')
    document.body.insertAdjacentHTML('beforeend', '<div id="modal-root" class="open"></div>')
    swipe('text', innerWidth * 0.6)
    document.getElementById('modal-root')!.remove()
    document.querySelector('.tab-hdr')!.className = 'hdr'
    swipe('text', innerWidth * 0.6)
    expect(taps).not.toHaveBeenCalled()
  })
})
