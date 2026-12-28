# Workout view: colossus / cards / list / compact

The active workout screen (`frontend/src/views/Workout.jsx`) has four layouts, chosen by
`S.workoutView` (`'colossus' | 'cards' | 'list' | 'compact'`). All four use the
same active session and completion pipeline.

| Value | What you see |
|---|---|
| `cards` | One unit at a time, `Prev` / `Next` + swipe. The original flow. |
| `list` | Every unit stacked and scrollable. Each non-current unit has a **Set current** chip in its header; completion still auto-advances the current marker, starts rest and can open the top-weight sheet. Blocks render with the `compact` `ExerciseBlock` prop (smaller). |
| `compact` | The set table, and what a new profile starts with. Every exercise stacked and rendered `dense`: name, ⋯ menu, set rows, rest, Add set. A **Last time** column (`lib/last-set.ts`) shows the same set last time; a tap takes its numbers over. The − and + are on a number pad (`components/NumberPad.jsx`) that replaces the phone's keyboard for set fields. The rest runs as a bar under the set it follows (`components/SetRestBar.jsx`); the docked bar steps aside while that one is on screen. Completed sets are green. The plan and Set current are in the ⋯ menu, and the header leaves out the volume. |
| `colossus` | One set at a time in huge numbers, with the bar drawn as loaded and the sets below as a table (`components/WorkoutHero.jsx`). The default here. It took the place of the old Focus layout: a saved `focus` moves over when the copy is loaded (`toHeroPage` in `store/useStore.js`). |

Everything `compact` hides is still on the ⋯ menu (note, details, history, bar weight,
progression settings) or is display-only.

Unknown / absent values read as `cards`, so a profile written before the setting existed is
unchanged.

Orthogonal to all four: **Settings → During a workout → Workout controls** (`S.wc`) decides
whether Move / Swap / Remove, the pair buttons, the drop/burst shortcuts and the `+/-`
steppers show inline. The lean default keeps them in each exercise's ⋯ menu; turning
`exerciseButtons` on adds a footer Move / Swap / Remove row that acts on the current unit
(and, in `list` / `compact`, the "…act on the exercise marked Current" hint).

## Where it is set

- **Saved default:** Settings → During a workout → **Workout view** (a 4-way `Segmented`).
- **In a workout:** the header's **⋮** button opens a `menuSheet` with the four layouts; picking
  one writes `s.active.workoutView` and `S.workoutView`, so the next workout starts with it. A past
  workout being logged or corrected keeps its choice to itself.

`beginWorkout` / `beginBackfill` (`frontend/src/sheets.jsx`) snapshot `S.workoutView` onto
`s.active.workoutView` when the session is created, and the render prefers
`A.workoutView || S.workoutView`. So
changing the saved default in Settings never disturbs a workout already in progress.

## Tests

Component-level, no new `lib/` helper:

- `frontend/src/views/Workout.test.jsx` — `workout list view`, `workout compact view`
  and `workout view header menu` describe blocks.
- `frontend/src/views/Settings.workoutview.test.jsx` — the 4-way Segmented.
- `frontend/src/sheets.workoutview.test.jsx` — `beginWorkout` / backfill snapshot behaviour.
