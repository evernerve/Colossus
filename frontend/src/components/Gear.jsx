// The weight, drawn: what lib/gear.ts worked out, in steel, black rubber and the accent. Decoration
// beside the words under it, so it is hidden from a screen reader. One set of gradients per page.
import { useId } from 'react'
import { STACK, bellHeight, plateShapes, stackPlates } from '../lib/gear.ts'

const Y = 66

function Metal({ id }) {
  return <defs>
    <linearGradient id={id + 'm'} x2="0" y2="1"><stop stopColor="#5d6672" /><stop offset=".3" stopColor="#eef2f6" /><stop offset=".55" stopColor="#8b95a2" /><stop offset="1" stopColor="#2d343d" /></linearGradient>
    <linearGradient id={id + 'k'} x2="0" y2="1"><stop stopColor="#5b6470" /><stop offset=".12" stopColor="#2b313a" /><stop offset=".5" stopColor="#1a1f26" /><stop offset="1" stopColor="#0b0e12" /></linearGradient>
    <linearGradient id={id + 'a'} className="gear-acc" x2="0" y2="1"><stop /><stop offset=".16" /><stop offset=".6" /><stop offset="1" /></linearGradient>
  </defs>
}

/** `kind` and `load` as lib/gear.ts and lib/plates.ts give them; `weight` for the dumbbell and the stack. */
export default function Gear({ kind, load, weight, unit }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  if (kind === 'body') return null
  const m = `url(#${id}m)`, k = `url(#${id}k)`, a = `url(#${id}a)`
  let draw
  if (kind === 'bar' || kind === 'plates') {
    const plates = plateShapes(load, unit)
    const side = <>
      <rect x="6" y={Y - 6.5} width="90" height="13" rx="3" fill={m} />
      <rect x="95" y={Y - 11} width="8" height="22" rx="2" fill={m} />
      {plates.map((p, i) => <rect key={i} x={94 - p.x} y={Y - p.h / 2} width={p.w} height={p.h} rx={Math.min(5, p.w / 2.4)} fill={p.big ? k : a} />)}
    </>
    draw = <>
      <rect x="96" y={Y - 3.5} width="201" height="7" fill={m} />
      {side}
      <g transform="translate(393 0) scale(-1 1)">{side}</g>
    </>
  } else if (kind === 'dumbbell') {
    const h = bellHeight(weight, unit)
    const head = (x, hh) => [x, 393 - x - 22].map(q => <rect key={q} x={q} y={Y - hh / 2} width="22" height={hh} rx="6" fill={k} />)
    draw = <>
      <rect x="120" y={Y - 8} width="153" height="16" rx="6" fill={m} />
      {head(94, h * .86)}{head(118, h)}
      {[141, 249].map(x => <rect key={x} x={x} y={Y - 13} width="4" height="26" rx="2" fill={a} />)}
    </>
  } else {
    const on = stackPlates(weight, unit)
    draw = <>
      <rect x="194" y="0" width="5" height="132" fill={m} />
      {Array.from({ length: STACK }, (_, i) => <rect key={i} x="136" y={5 + i * 13.7} width="121" height="11.5" rx="3.5" fill={i < on ? a : k} />)}
      {on > 0 && <rect x="252" y={8 + (on - 1) * 13.7} width="26" height="6" rx="3" fill={m} />}
    </>
  }
  return <svg className="gear" viewBox="0 0 393 132" aria-hidden="true"><Metal id={id} />{draw}</svg>
}

/** The empty bar that runs out of the card of an empty workout. */
export function BareBar() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const m = `url(#${id}m)`
  return <svg className="barebar" viewBox="0 0 353 112" preserveAspectRatio="xMinYMid slice" aria-hidden="true"><Metal id={id} />
    <rect x="118" y="78" width="900" height="7" fill={m} /><rect x="-10" y="75" width="118" height="13" rx="3" fill={m} /><rect x="106" y="69" width="9" height="25" rx="2" fill={m} />
  </svg>
}
