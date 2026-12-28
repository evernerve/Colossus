// @vitest-environment happy-dom
// An exercise of your own that was given a catalogue exercise's picture shows it in the workout too.
import { expect, it } from 'vitest'
import { hasWorkoutMedia } from './WorkoutThumb.jsx'

const mine = { id: 'c1', n: 'Meadow Rows', custom: true, bp: 'back', tg: 'lats', eq: 'barbell' }

it('counts a borrowed picture', () => {
  expect(hasWorkoutMedia({ ...mine, mediaFrom: '4038' })).toBe(true)
})
it('and still nothing for one without any, or naming an exercise that does not exist', () => {
  expect(hasWorkoutMedia(mine)).toBe(false)
  expect(hasWorkoutMedia({ ...mine, mediaFrom: 'nope' })).toBe(false)
})
