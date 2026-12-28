// Workouts as text and files (lib/workout-exchange.ts, docs/WORKOUT_EXCHANGE.md): a .colossus file opened with the app
// starts at once, and the paste button beside Start takes the answer as text, shows the workout in it
// and saves it only when the user says so. "Copy workout as compact text" is in a workout's menu (sheets.jsx
// workoutOptionsSheet). Nothing is sent anywhere by the app.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'
import { copyText } from '../lib/clipboard.js'
import { exerciseNameText, fmtDate, fmtNum, todayISO } from '../lib/format.ts'
import { exOr } from '../lib/exercises.ts'
import { applyPastedWorkout, isRunning, problemsText, readPastedWorkout } from '../lib/workout-exchange.ts'
import { onWorkoutFile } from '../lib/workout-file.js'
import { beginWorkout } from '../sheets.jsx'
import { startOrPreview } from './StartSheets.jsx'
import { Button } from './ui.jsx'

const ui = () => useUI.getState()
const toast = m => ui().toast(m)
const copy = async (text, done) => toast(await copyText(text) ? done : t('Could not copy'))

const rowText = r => (r.w ? fmtNum(r.w) + ' × ' : '') + (r.sec != null ? r.sec + ' s' : r.r)

const MAX_FILE = 256 * 1024
const isForToday = target => !!target.until || target.d === todayISO()

function Preview({ result }) {
  const { routine, target, created } = result
  return <div data-paste-preview>
    <h4 className="sec">{routine.name}{target.until ? '' : ' · ' + fmtDate(target.d)}</h4>
    {target.note && <div className="muted small" style={{ marginBottom: 10, lineHeight: 1.4 }}>{target.note}</div>}
    <div className="list" style={{ marginBottom: 12 }}>
      {target.ex.map((e, i) => <div key={i} className="item"><div className="grow">
        <div className="tt">{exerciseNameText(exOr(e.id))}</div>
        {e.rows.some(r => r.warmup) && <div className="ss dim">{t('Warm-up')}: {e.rows.filter(r => r.warmup).map(rowText).join(', ')}</div>}
        <div className="ss">{e.rows.filter(r => !r.warmup).map(rowText).join(', ')} {target.unit}</div>
      </div></div>)}
    </div>
    {created && <div className="dim small" style={{ marginBottom: 12, lineHeight: 1.4 }}>{t('Added as a new routine. Nothing you already have is touched.')}</div>}
  </div>
}

function PasteWorkout({ close, given = '' }) {
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const [text, setText] = useState(given)
  const plan = useMemo(() => (text.trim() ? readPastedWorkout(text) : null), [text])
  // Tried on a copy: what the preview shows is what Save does.
  const result = useMemo(() => (plan ? applyPastedWorkout(structuredClone(S), plan) : null), [plan, S])
  const save = start => {
    let saved
    update(s => { saved = applyPastedWorkout(s, plan) })
    if (!saved || saved.problems) return
    close()
    if (start) startOrPreview([saved.routine.id])
    else toast(t('Saved. It’s ready on the Workout tab.'))
  }
  const forToday = result?.target && isForToday(result.target)
  const file = useRef(null)
  const onFile = async e => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      if (f.size > MAX_FILE) throw new Error('too big')
      setText(await f.text())
    } catch { toast(t('This file could not be opened.')) }
  }
  return <>
    <h3>{t('Paste workout')}</h3>
    <textarea className="input" rows={plan ? 2 : 5} autoCapitalize="off" autoCorrect="off" spellCheck={false} value={text}
      onChange={e => setText(e.target.value)} aria-label={t('Paste workout')} placeholder={t('Paste the workout here.')} style={{ marginBottom: 12 }} />
    {!plan && <>{/* No accept list: Android greys out a file type it does not know. */}
      <input ref={file} type="file" hidden onChange={onFile} />
      <Button icon="folder" onClick={() => file.current?.click()}>{t('Pick a file')}</Button><div style={{ height: 12 }} /></>}
    {text.trim() && !plan && <div className="small" role="alert" style={{ color: 'var(--gold-ink)', lineHeight: 1.4 }}>{t('There is no workout in this text. Make sure you copied all of it.')}</div>}
    {result?.problems && <>
      <div className="small" role="alert" style={{ color: 'var(--gold-ink)', marginBottom: 12, lineHeight: 1.4 }}>{t('This workout doesn’t fit yet. Copy the reason and send it to whoever made it.')}</div>
      <Button icon="copy" onClick={() => copy(problemsText(result.problems), t('Copied'))}>{t('Copy the reason')}</Button>
    </>}
    {result?.target && <>
      <Preview result={result} />
      <Button variant="primary" icon="check" onClick={() => save(false)}>{t('Save as next workout')}</Button>
      {forToday && !S.active && <><div style={{ height: 8 }} /><Button variant="tinted" icon="play" onClick={() => save(true)}>{t('Start workout')}</Button></>}
    </>}
  </>
}

export const pasteWorkoutSheet = (given = '') => ui().openSheet(close => <PasteWorkout close={close} given={given} />)

/**
 * A workout opened from a file or shared to the app: it runs at once, with no check-in or weigh-in
 * in between (the workout itself takes both later). One for another day is saved for that day; with a workout already running, or when it does
 * not fit, the sheet shows it instead, and nothing is replaced. The running workout's own file goes
 * back to it.
 */
export function openWorkoutText(text) {
  const { S, update } = useStore.getState()
  let plan = readPastedWorkout(text)
  const fits = p => !!applyPastedWorkout(structuredClone(S), p).target
  // A rotation or a coach week decides what is next: this one was opened to train now, so today.
  if (plan && !plan.date && !fits(plan) && fits({ ...plan, date: todayISO() })) plan = { ...plan, date: todayISO() }
  // Opened again while it runs: back to it, as it stands. beginWorkout resumes, it never replaces.
  if (plan && S.active && isRunning(S, plan)) { ui().closeAll(); beginWorkout([], null); return }
  if (!plan || !fits(plan) || S.active) { pasteWorkoutSheet(text); return }
  let saved
  update(s => { saved = applyPastedWorkout(s, plan) })
  if (!saved?.target) return
  // Whatever sheet was left open would lie over the workout.
  if (isForToday(saved.target)) { ui().closeAll(); beginWorkout([saved.routine.id], null) }
  else toast(t('Saved for {0}.', fmtDate(saved.target.d)))
}

/** Listens for those for the whole app; one that arrives before the app is set up waits. */
export function useWorkoutFiles(ready) {
  const isReady = useRef(ready)
  const waiting = useRef(null)
  isReady.current = ready
  useEffect(() => {
    let stop = null, gone = false
    onWorkoutFile(e => {
      if (e.failed) { toast(t('This file could not be opened.')); return }
      const text = String(e.text || '')
      if (isReady.current) openWorkoutText(text); else waiting.current = text
    }).then(f => { if (gone) f(); else stop = f })
    return () => { gone = true; stop?.() }
  }, [])
  useEffect(() => {
    if (!ready || waiting.current == null) return
    const text = waiting.current
    waiting.current = null
    setTimeout(() => openWorkoutText(text), 0)
  }, [ready])
}

/** The small paste button beside Start on the Workout tab. */
export function PasteButton() {
  // Settings → Workout: it can be put away, with Copy workout as compact text in a workout's menu; a file still opens.
  // (The key keeps the name the setting was first saved under.)
  const shown = useStore(s => s.S.claudeButtons !== false)
  if (!shown) return null
  return <Button variant="tinted" className="home-paste" icon="clipboard" aria-label={t('Paste workout')} title={t('Paste workout')} onClick={() => pasteWorkoutSheet()} />
}
