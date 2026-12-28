// One-handed reach: pulling a tab down at its very top brings the whole page, title and buttons as they
// are, down to the thumb. Scrolling up closes the space again before the list moves. Settings → Layout
// options switches it off.
//
// The page is moved, never laid out again, so it keeps up with the finger on a long list too.
export const REACH = 0.34      // of the screen's height
const SLOP = 8
const FLICK = 0.4              // px per ms

/** Where the space rests after a finger let go: open (1) or closed (0). */
export function settle(p, v) {
  if (Math.abs(v) > FLICK) return v > 0 ? 1 : 0
  return p > 0.45 ? 1 : 0
}
/** How far open after a drag of `dy` from `from`: opening follows at two thirds, closing with the finger. */
export function follow(from, dy, height) {
  const p = from + (dy > 0 ? dy * 0.66 : dy) / height
  return Math.min(1, Math.max(0, p))
}

let open = 0, height = 0, timer, moved = null
const root = () => document.documentElement
const pageOf = doc => doc.querySelector('#app > .page:not(.under) > .page-in:has(.tab-hdr)')
function show(p, slide) {
  open = p
  clearTimeout(timer)
  const el = pageOf(document)
  if (moved && moved !== el) moved.style.cssText = ''
  moved = el
  if (!el) return
  el.style.transition = slide ? 'transform .3s cubic-bezier(.32,.72,0,1)' : ''
  el.style.transform = p > 0 || slide ? `translateY(${Math.round(p * height)}px)` : ''
  // Nothing is left on a page that is closed: a transform is a box of its own for what is fixed in it.
  if (slide) timer = setTimeout(() => { el.style.transition = ''; if (!p) el.style.transform = '' }, 320)
}
/** Another page starts closed. */
export const closeReach = () => { if (open) show(0, false) }

export function installReach(win = window) {
  const doc = win.document
  let g = null
  const onStart = e => {
    g = null
    if (e.touches.length !== 1 || win.scrollY > 0 || root().dataset.reach === 'off') return
    if (doc.querySelector('#modal-root.open') || !pageOf(doc)) return
    if (e.target.closest?.('input,textarea,select,[data-nodrag],[data-reordering],[data-drag-handle],.lay-grip,#tabbar,.resume-bar')) return
    const t = e.touches[0]
    height = win.innerHeight * REACH
    g = { x: t.clientX, y: t.clientY, from: open, height, lastY: t.clientY, lastT: e.timeStamp, v: 0, on: false }
    // Only a touch that may pull is listened to closely: a page that cannot be pulled scrolls untouched.
    doc.addEventListener('touchmove', onMove, { passive: false })
  }
  const done = () => { g = null; doc.removeEventListener('touchmove', onMove) }
  const onMove = e => {
    if (!g) return
    const t = e.touches[0], dy = t.clientY - g.y
    if (!g.on) {
      if (Math.abs(dy) < SLOP && Math.abs(t.clientX - g.x) < SLOP) return
      if (Math.abs(t.clientX - g.x) > Math.abs(dy) || (dy < 0 && !open) || !e.cancelable || doc.querySelector('[data-reordering]')) { done(); return }
      g.on = true
      g.y = t.clientY
    }
    if (e.timeStamp > g.lastT) { g.v = (t.clientY - g.lastY) / (e.timeStamp - g.lastT); g.lastY = t.clientY; g.lastT = e.timeStamp }
    e.preventDefault()
    show(follow(g.from, t.clientY - g.y, g.height), false)
  }
  const onEnd = () => {
    if (g?.on) show(settle(open, g.v), true)
    done()
  }
  doc.addEventListener('touchstart', onStart, { passive: true })
  doc.addEventListener('touchend', onEnd)
  doc.addEventListener('touchcancel', onEnd)
  return () => {
    done(); closeReach()
    doc.removeEventListener('touchstart', onStart)
    doc.removeEventListener('touchend', onEnd)
    doc.removeEventListener('touchcancel', onEnd)
  }
}
