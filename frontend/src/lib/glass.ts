// The bend of light at the edge of the glass bars (the tab bar and the bar of a running workout).
// Blur and a lit rim are plain CSS (redesign.css); this adds an SVG displacement filter behind them,
// which only Chromium draws in a backdrop-filter: Chrome, Edge and the Android app. Everywhere else,
// and with less transparency or less motion asked for, the bars keep the plain blur.
// Each filter is drawn once per size, so a bar costs nothing extra until it is resized.

/** The displacement map of a pill `w` x `h`: red pushes sideways, green up and down, 128 is still.
 *  Only a band along the rim bends, more the closer to the edge. */
export function lensMap(w: number, h: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h * 4), r = h / 2, band = Math.min(16, r * 0.7)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const cx = Math.max(r, Math.min(w - r, i + 0.5)), dx = i + 0.5 - cx, dy = j + 0.5 - r, d = Math.hypot(dx, dy) || 1
    const e = Math.max(0, Math.min(1, 1 - (r - d) / band)), k = e * e * 127, o = (j * w + i) * 4
    out[o] = 128 - dx / d * k
    out[o + 1] = 128 - dy / d * k
    out[o + 2] = 128
    out[o + 3] = 255
  }
  return out
}

/** Whether this engine draws an SVG filter behind an element. Safari and Firefox parse it and draw nothing. */
export const bends = (ua: string): boolean => /Chrome\/\d/.test(ua)

const NS = 'http://www.w3.org/2000/svg'
const made = new Set<string>()
let defs: SVGSVGElement | null = null

function lens(w: number, h: number): string | null {
  const id = `lens-${w}x${h}`
  if (made.has(id)) return id
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const x = c.getContext('2d')
  if (!x) return null
  const im = x.createImageData(w, h)
  im.data.set(lensMap(w, h))
  x.putImageData(im, 0, 0)
  if (!defs) {
    defs = document.createElementNS(NS, 'svg')
    defs.setAttribute('aria-hidden', 'true')
    defs.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden')
    document.body.append(defs)
  }
  const el = (name: string, attrs: Record<string, string | number>, parent: Element): Element => {
    const n = document.createElementNS(NS, name)
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v))
    parent.append(n)
    return n
  }
  const f = el('filter', { id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, defs)
  el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 3.5, result: 'b' }, f)
  el('feImage', { href: c.toDataURL(), x: 0, y: 0, width: w, height: h, result: 'm' }, f)
  el('feDisplacementMap', { in: 'b', in2: 'm', scale: Math.round(h * 0.75), xChannelSelector: 'R', yChannelSelector: 'G' }, f)
  made.add(id)
  return id
}

const watched = new WeakSet<Element>()
const BARS: [string, string][] = [['#tabbar', '--lens-tabs'], ['.resume-bar', '--lens-resume']]

function fit(el: HTMLElement, name: string): void {
  const w = el.offsetWidth, h = el.offsetHeight
  const id = w && h ? lens(w, h) : null
  if (id) el.style.setProperty(name, `url(#${id})`)
}

/** Marks the bars while the page scrolls (data-moving, redesign.css): blurring and bending what passes
 *  under them is drawn anew every frame, which a phone feels. Glass again once the page rests. */
export function restWhileMoving(win: Window = window, rest = 240): () => void {
  const doc = win.document
  let timer = 0, moving = false
  const mark = (on: boolean) => {
    moving = on
    for (const [sel] of BARS) doc.querySelector(sel)?.toggleAttribute('data-moving', on)
  }
  const onScroll = () => {
    if (!moving) mark(true)
    win.clearTimeout(timer)
    timer = win.setTimeout(() => mark(false), rest)
  }
  win.addEventListener('scroll', onScroll, { passive: true })
  return () => { win.clearTimeout(timer); mark(false); win.removeEventListener('scroll', onScroll) }
}

/** Watches for the glass bars and bends the page behind each. Does nothing where it cannot be drawn. */
export function startGlass(): void {
  restWhileMoving()
  if (typeof ResizeObserver !== 'function' || !bends(navigator.userAgent)) return
  const calm = (q: string) => window.matchMedia?.(q).matches
  if (calm('(prefers-reduced-transparency: reduce)') || calm('(prefers-reduced-motion: reduce)')) return
  const names = new Map<Element, string>()
  const ro = new ResizeObserver(es => { for (const e of es) fit(e.target as HTMLElement, names.get(e.target) || '') })
  const look = () => {
    for (const [sel, name] of BARS) {
      const el = document.querySelector(sel)
      if (!el || watched.has(el)) continue
      watched.add(el)
      names.set(el, name)
      ro.observe(el)
    }
  }
  look()
  // The bars come and go with the page they belong to; both are drawn near the top of the app.
  new MutationObserver(look).observe(document.getElementById('root') || document.body, { childList: true, subtree: true })
}
