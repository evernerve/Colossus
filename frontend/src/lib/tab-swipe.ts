// A sideways swipe on a tab's main page goes to the tab beside it. The page follows the finger; let
// go far enough or fast enough, it presses that tab's own button, so the tab opens as a tap opens it
// (where it was left, components/TabBar.jsx) and slides in from its side (lib/page-motion.js).
//
// Nothing that takes a sideways drag itself is touched: strips that scroll, sliders, charts, and rows
// with a swipe of their own.
const OWN_DRAG = 'input[type="range"],input:focus,textarea,select,video,audio,[role="slider"],[contenteditable="true"],.chart-i,[data-swipe-ignore],[data-nodrag],[data-reordering],[data-drag-handle],.lay-grip'
const SLOP = 10
const RATIO = 1.4             // this much more sideways than up or down
const FAR = 0.28              // of the width
const FLICK = 0.45            // px per ms
const FLICK_MIN = 32

/** Sideways ('x'), left to the page ('y'), or too early to say (null). */
export function swipeAxis(dx: number, dy: number): 'x' | 'y' | null {
  const ax = Math.abs(dx), ay = Math.abs(dy)
  if (Math.max(ax, ay) < SLOP) return null
  return ax >= ay * RATIO ? 'x' : 'y'
}

/** Where letting go leads: 1 the next tab, -1 the one before, 0 stays. `v` in px per ms, signed like dx. */
export function swipeGoes(dx: number, v: number, width: number, rtl = false): -1 | 0 | 1 {
  const far = Math.abs(dx) >= width * FAR && v * Math.sign(dx) > -FLICK
  const flick = Math.abs(dx) >= FLICK_MIN && v * Math.sign(dx) >= FLICK
  if (!far && !flick) return 0
  return (dx < 0) !== rtl ? 1 : -1
}

/** Whether something between `el` and the page scrolls sideways. */
function scrollsSideways(el: Element | null, page: Element, win: Window): boolean {
  for (let n = el; n && n !== page; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 1 && /auto|scroll/.test(win.getComputedStyle(n).overflowX)) return true
  }
  return false
}

/** The page let go of leaves the way it was going while the new one slides in beside it. React takes it
 *  out of the document; it is put back, as it was, in a layer of its own for the length of the slide. */
function carryOut(page: HTMLElement, dx: number, win: Window): () => void {
  const doc = win.document, app = page.parentElement, root = doc.documentElement, y = win.scrollY
  if (!app) return () => {}
  root.style.setProperty('--swiped', `${dx}px`)      // where the new page starts (index.css viewpush)
  const box = doc.createElement('div'), inner = doc.createElement('div')
  box.className = 'slide-copy swiped'
  box.inert = true
  box.setAttribute('aria-hidden', 'true')
  inner.id = 'app'
  box.append(inner)
  const done = () => { seen.disconnect(); win.clearTimeout(late); box.remove(); root.style.removeProperty('--swiped') }
  const seen = new MutationObserver(() => {
    if (page.isConnected) return
    seen.disconnect()
    inner.append(page)
    doc.body.append(box)
    box.scrollTop = y
    const out = page.animate?.([{ transform: `translateX(${dx}px)` }, { transform: `translateX(${dx < 0 ? '-' : ''}100vw)` }], { duration: 300, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' })
    if (out) out.onfinish = done; else done()
  })
  seen.observe(app, { childList: true })
  const late = win.setTimeout(done, 1500)
  return done
}

interface Drag { x: number; y: number; page: HTMLElement; before: HTMLElement | null; after: HTMLElement | null; rtl: boolean; on: boolean; dx: number; v: number; lastX: number; lastT: number }

export function installTabSwipe(win: Window = window): () => void {
  const doc = win.document
  let g: Drag | null = null, freeClick = () => {}, endSlide = () => {}
  const still = () => doc.documentElement.classList.contains('reduce-motion') || !!win.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  const onStart = (e: TouchEvent) => {
    if (g) return release(0)            // a second finger
    if (e.touches.length !== 1 || doc.querySelector('#modal-root.open')) return
    const el = e.target as Element, page = el.closest?.<HTMLElement>('#app > .page:not(.under)')
    if (!page || !page.querySelector('.tab-hdr') || el.closest(OWN_DRAG) || scrollsSideways(el, page, win)) return
    const tabs = [...doc.querySelectorAll<HTMLElement>('#tabbar button')], at = tabs.findIndex(b => b.classList.contains('on'))
    if (at < 0) return
    const { clientX: x, clientY: y } = e.touches[0]!
    g = { x, y, page, before: tabs[at - 1] || null, after: tabs[at + 1] || null, rtl: doc.documentElement.dir === 'rtl', on: false, dx: 0, v: 0, lastX: x, lastT: e.timeStamp }
    doc.addEventListener('touchmove', onMove, { passive: true })
  }
  const onMove = (e: TouchEvent) => {
    if (!g) return
    const { clientX: x, clientY: y } = e.touches[0]!
    if (!g.on) {
      const axis = swipeAxis(x - g.x, y - g.y)
      if (!axis) return
      // Held first, a tile is being moved instead.
      if (axis === 'y' || doc.querySelector('[data-reordering]')) { drop(); return }
      g.on = true
      g.x = x
      g.page.style.willChange = 'transform'
    }
    if (e.timeStamp > g.lastT) { g.v = (x - g.lastX) / (e.timeStamp - g.lastT); g.lastX = x; g.lastT = e.timeStamp }
    const to = ((x - g.x < 0) !== g.rtl) ? g.after : g.before
    // No tab on that side: the page gives a little and comes back.
    g.dx = (x - g.x) * (to ? 1 : 0.2)
    if (!still()) g.page.style.transform = `translateX(${g.dx}px)`
  }
  const drop = () => { g = null; doc.removeEventListener('touchmove', onMove) }
  const release = (way: -1 | 0 | 1) => {
    const d = g
    drop()
    if (!d?.on) return
    const { page, dx } = d, to = way === 1 ? d.after : way === -1 ? d.before : null
    page.style.willChange = ''
    // The click a swipe can leave behind must not press what the finger started on.
    const eat = (e: Event) => { if (e.isTrusted) { e.stopPropagation(); e.preventDefault() } }
    freeClick()
    win.addEventListener('click', eat, { capture: true })
    const timer = win.setTimeout(() => freeClick(), 80)
    freeClick = () => { win.clearTimeout(timer); win.removeEventListener('click', eat, { capture: true }) }
    if (to) { endSlide(); if (!still()) endSlide = carryOut(page, dx, win); to.click(); return }
    page.style.transform = ''
    if (dx && !still()) page.animate?.([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.32,.72,0,1)' })
  }
  const onEnd = (e: TouchEvent) => {
    if (!g) return
    // A finger that rested before letting go has no speed left.
    const v = e.timeStamp - g.lastT > 80 ? 0 : g.v
    release(g.on ? swipeGoes(g.dx, v, win.innerWidth, g.rtl) : 0)
  }
  const onCancel = () => release(0)
  doc.addEventListener('touchstart', onStart, { passive: true })
  doc.addEventListener('touchend', onEnd)
  doc.addEventListener('touchcancel', onCancel)
  return () => {
    drop(); freeClick(); endSlide()
    doc.removeEventListener('touchstart', onStart)
    doc.removeEventListener('touchend', onEnd)
    doc.removeEventListener('touchcancel', onCancel)
  }
}
