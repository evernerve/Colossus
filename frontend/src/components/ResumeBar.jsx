// The way back to a workout you stepped away from: a bar over the tabs with its name and running
// time. A past workout being edited or logged after the fact has no clock to run.
import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { useUI } from '../store/useUI.js'
import Elapsed from './Elapsed.jsx'
import Icon from './Icon.jsx'

const mmss = sec => Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0')

// The rest beside the workout's own clock, in a pill that empties with it.
function RestLeft() {
  const timer = useUI(s => (s.timer && !s.work && !s.countIn ? s.timer : null))
  if (!timer) return null
  const pct = timer.ready ? 0 : Math.max(0, Math.min(1, (timer.left ?? timer.total) / timer.total))
  return <span className={'resume-rest' + (timer.ready ? ' ready' : '')}><i aria-hidden="true" style={{ transform: `scaleX(${pct})` }} />
    <span><Icon name="timer" />{timer.ready ? t('Ready') : mmss(timer.left)}</span></span>
}

export default function ResumeBar() {
  const nav = useNavigate()
  const loc = useLocation()
  const active = useStore(s => s.S.active)
  const from = useRef(null)
  const show = !!active && loc.pathname !== '/workout'
  // Everything that sits above the tabs moves up by the bar's height (index.css --resume-h).
  useEffect(() => {
    document.body.classList.toggle('has-resume', show)
    return () => document.body.classList.remove('has-resume')
  }, [show])
  if (!show) return null
  const editing = !!active.editingWorkoutId
  const clock = !editing && !active.backfill && active.start > 0
  const word = editing ? t('Edit workout') : t('Resume')
  // A swipe up opens it as a tap does.
  const start = e => { from.current = e.clientY }
  const move = e => { if (from.current != null && from.current - e.clientY > 16) { from.current = null; nav('/workout') } }
  const end = () => { from.current = null }
  return <button type="button" className="resume-bar" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onClick={() => nav('/workout')} aria-label={active.name ? word + ', ' + active.name : word}>
    <span className="grow">{active.name || t('Workout')}</span>
    <RestLeft />
    <span className="resume-t">{clock ? <Elapsed start={active.start} pausedAt={active.endSet || active.pausedAt} /> : word}</span>
  </button>
}
