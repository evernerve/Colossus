// The Colossus workout page (Settings → Workout → Layout): the set you are on in huge numbers with its
// bar drawn over them, and between two sets the rest as one huge clock while the page drains. The rows
// under it are the ones of every layout (views/Workout.jsx ExerciseBlock), so nothing is missing here.
import { useEffect, useState } from 'react'
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'
import { nameIn } from '../lib/a11y-name.js'
import { REST_MAX } from '../lib/duration.js'
import { recordKindsText } from './SetRecord.jsx'
import { adjustRestSheet } from './RestTimer.jsx'
import { NumberField } from './ui.jsx'
import Icon from './Icon.jsx'

const clock = sec => Math.floor(sec / 60) + ':' + String(Math.max(0, Math.floor(sec % 60))).padStart(2, '0')

/** Whether the rest takes the page: one that runs, not a hold, a count-in or a rest that is over. */
export const restFills = s => !!s.timer && !s.timer.ready && !s.work && !s.countIn

/** One huge number with − and + under it. `cell` as ExerciseBlock hands it over (heroCell). */
export function HeroNumber({ cell, unit }) {
  const shown = String(cell.value ?? '')
  return <div className={'stp hero-n' + (shown.length > 3 ? ' long' : '') + (shown.length > 4 ? ' longer' : '')} role="group" aria-label={cell.label}>
    <button type="button" aria-label={nameIn(cell.label, t('Decrease'))} onClick={() => cell.step(-1)}><Icon name="minus" /></button>
    <span className="val"><NumberField decimal={cell.dec} nullable={cell.opt} value={cell.value ?? ''} placeholder="–" aria-label={cell.label}
      inputMode="none" data-dec={cell.dec ? '1' : undefined} onChange={cell.set} /></span>
    <span className="hero-u" aria-hidden="true">{unit}</span>
    <button type="button" aria-label={nameIn(cell.label, t('Increase'))} onClick={() => cell.step(1)}><Icon name="plus" /></button>
  </div>
}

/** "+0:23": how long the rest has been over, quietly over the name. */
export function RestOver() {
  const at = useUI(s => (s.timer?.ready && !s.work && !s.countIn ? s.timer.endsAt : null))
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (at == null) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [at])
  if (at == null) return null
  return <div className="hero-over" role="status"><Icon name="timer" />{t('Ready')} <span aria-hidden="true">+{clock(Math.max(0, (now - at) / 1000))}</span></div>
}

/** The rest: the whole page. `kinds` are the records the set before it set, `next` what comes after. */
export function RestHero({ kinds, assisted, next }) {
  const timer = useUI(s => (restFills(s) ? s.timer : null))
  if (!timer) return null
  const word = timer.kind === 'switch' ? t('Switch sides') : timer.paused ? t('Paused') : null
  const record = kinds?.length > 0
  return <div className="resthero" data-tour="rest">
    <div className={'resthero-w' + (record ? ' gold' : '')} role="status">
      <Icon name={record ? 'starFill' : 'check'} />{word || (record ? recordKindsText(kinds.slice(0, 1), assisted) : t('Rest'))}</div>
    <button type="button" className="resthero-t" onClick={adjustRestSheet} aria-label={clock(timer.left) + '. ' + t('Change the time left')}>{clock(timer.left)}</button>
    {next && <div className="resthero-n">{t('Next set')}: <b>{next}</b></div>}
  </div>
}

/** The water behind the page: full when the rest starts, gone when it ends. */
export function RestWater() {
  const timer = useUI(s => (restFills(s) ? s.timer : null))
  const pct = timer ? Math.max(0, Math.min(1, (timer.left ?? timer.total) / timer.total)) : 0
  return <div className={'restwater' + (timer ? ' on' : '')} aria-hidden="true"><i style={{ transform: `scaleY(${pct})` }} /></div>
}

/** The bar at the bottom: one main button, or the rest's own while it runs. */
export function WorkoutDock({ main, onSkip }) {
  const resting = useUI(restFills)
  const paused = useUI(s => !!s.timer?.paused)
  const full = useUI(s => (s.timer?.left ?? 0) >= REST_MAX)
  // A hold, its count-in and a chain of holds bring their own bar (RestTimer.jsx).
  const busy = useUI(s => !!(s.work || s.countIn || (s.timer && !s.timer.ready && s.timer.autoNext)))
  const { addRest, pauseRest, resumeRest } = useUI.getState()
  if (busy) return null
  if (resting) return <div className="wk-dock rest" id="wk-dock">
    <button type="button" className="glass round" aria-label={t('Less time') + ', ' + t('{0} seconds', 15)} onClick={() => addRest(-15)}>−15</button>
    <button type="button" className="glass round" aria-label={t(paused ? 'Resume' : 'Pause')} aria-pressed={paused} onClick={() => (paused ? resumeRest() : pauseRest())}><Icon name={paused ? 'play' : 'pause'} /></button>
    <button type="button" className="go" onClick={onSkip}>{t('Skip')}</button>
    <button type="button" className="glass round" aria-label={t('More time') + ', ' + t('{0} seconds', 15)} disabled={full} onClick={() => addRest(15)}>+15</button>
  </div>
  if (!main) return null
  return <div className="wk-dock" id="wk-dock">
    <button type="button" className={'go' + (main.win ? ' win' : '')} onClick={main.onClick} {...{ [main.mark]: '' }}><Icon name={main.icon} />{main.label}</button>
  </div>
}

/** One piece per exercise, as long as it has sets, filling up as they are done. A tap goes there. */
export function WorkoutSegments({ units, entries, cur, nameOf, onPick }) {
  return <div className="wsegs" role="group" aria-label={t('Exercises')}>
    {units.map(u => {
      const sets = u.flatMap(i => entries[i]?.sets || [])
      const done = sets.filter(x => x.done).length
      return <button key={u.join('-')} type="button" className={u.includes(cur) ? 'on' : ''} aria-current={u.includes(cur) ? 'true' : undefined}
        style={{ flexGrow: Math.max(1, sets.length), '--f': sets.length ? done / sets.length : 0 }}
        aria-label={nameOf(u) + ', ' + done + '/' + sets.length} onClick={() => onPick(u)}><i /></button>
    })}
  </div>
}
