// @vitest-environment happy-dom
// A copy saved before the redesigned workout page moves over to it once, and only once; the quiet
// header that came with the one-page layouts moves with it.
import { beforeEach, expect, it, vi } from 'vitest'

// Each test loads the store afresh: slow on a busy machine, so a longer limit than the default.
vi.setConfig({ testTimeout: 30000 })

const load = async () => { vi.resetModules(); return (await import('./useStore.js')).useStore.getState().S }
const save = s => localStorage.setItem('gym_state_v1', JSON.stringify(s))
beforeEach(() => localStorage.clear())

it('moves Cards to the new page with a quiet header, once', async () => {
  save({ workoutView: 'cards', wc: { exerciseChips: true, swipeSets: true } })
  const s = await load()
  expect(s.workoutView).toBe('colossus')
  expect(s.wc).toMatchObject({ exerciseChips: false, muscleMap: false, swipeSets: true })
  save({ ...s, workoutView: 'cards' })
  expect((await load()).workoutView).toBe('cards')
})
it('moves the other layouts too, and leaves what is chosen afterwards', async () => {
  save({ workoutView: 'compact', onePage: true })
  const s = await load()
  expect(s.workoutView).toBe('colossus')
  save({ ...s, workoutView: 'compact' })
  expect((await load()).workoutView).toBe('compact')
  localStorage.clear()
  save({ ...(await load()), workoutView: 'cards' })
  expect((await load()).workoutView).toBe('cards')
})
it('moves a profile and a running workout from Focus to Colossus, which took its place', async () => {
  save({ ...(await load()), workoutView: 'focus', active: { id: 'a', cur: 0, entries: [], workoutView: 'focus' } })
  const s = await load()
  expect(s.workoutView).toBe('colossus')
  expect(s.active.workoutView).toBe('colossus')
})
