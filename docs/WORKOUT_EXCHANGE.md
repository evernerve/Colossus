# Copy and paste workouts

The training log stays on the phone. One workout at a time goes out as short text, to a coach or an
AI chat, and the next one comes back as a file or as text. The app sends nothing itself.

1. History, the **...** on a workout (or Workout options in its sheet), **Copy as text**
   under Share.
2. Paste it wherever the next workout is made. The text has no instructions: whoever answers needs
   to know this page.
3. Open the `.colossus` file that comes back, and the workout starts. Or copy the answer and use
   **Paste workout**, the small button beside **Start an empty workout**: the app shows the workout,
   and **Save as next workout** keeps it for whenever you train next (14 days) or for its date.

Settings → Workout → **Paste workout** hides that button. **Copy as text** and workout files work either way.

## As a file (Android)

Tap the file, or share it to Colossus: the workout starts at once, without the check-in or weigh-in, whether or not the paste button is shown.

- The file holds the JSON object below and is named like `push-day.colossus`. Text around the object does
  no harm, so sharing a whole chat answer as text works too. At most 256 KB.
- With a `date` other than today it is saved for that day instead of started.
- Opening the same file again works: a template it made is used again, not made twice, and while
  that workout is running the app goes back to it.
- With another workout already running, or when the file does not fit, the paste sheet opens and shows it;
  the running workout is not touched.
- Android goes by the type another app gives a file, not only by its ending. It knows no type for
  `.colossus`, so most apps call it "a file" (octet-stream), which few apps besides Colossus open. An
  app that calls it text or JSON can still offer others. Android remembers "Always" per type.
- Colossus also takes JSON, plain text and unnamed files. One without a workout in it only says so.
- An app that cannot open the file: save it, then **Paste workout → Pick a file**.

`WorkoutFilePlugin.java` reads what Android hands over, `frontend/src/lib/workout-file.js` listens,
and `openWorkoutText` in `WorkoutPaste.jsx` starts it.

Code: `frontend/src/lib/workout-exchange.ts` (both formats), `frontend/src/lib/next-workout.ts` (saving),
`frontend/src/components/WorkoutPaste.jsx` (the buttons and the sheet).

## What the copied text holds

```
Colossus workout: Push
2026-12-22, 62 min, weights in kg
Note: Slept badly

Barbell Bench Press [0025], new record
Warm-up: 40 kg x 5
Sets: 60 kg x 8 (2 reps left), 60 kg x 7 (to failure)
Planned: 2 x 8 at 60 kg
Note: grip slipped
```

One workout and nothing else: done sets with warm-ups, what was planned, records, notes, length.

A set is weight x reps, a plan is sets x reps. In brackets after a set: reps left or RPE, to failure,
drops, rest-pause and the set's own note. `[0025]` is the exercise's id, for the answer.

## The answer

One JSON object anywhere in the answer:

```json
{"gymplan":1,"template":"Push","unit":"kg","note":"All sets reached 8, so 2.5 kg more.",
 "exercises":[{"id":"0025","rest":150,"sets":["40x5w","62.5x8","62.5x8","62.5x8"]}]}
```

| Field | |
|---|---|
| `gymplan` | always 1 |
| `template` or `new` | the name (or id) of a template the app has, or the name of a new one to make. Never both |
| `unit` | `kg` or `lb`, required |
| `exercises[].id` | an exercise of that template. An id is safest; a name must be the app's own, or with `new` one it can find |
| `exercises[].sets` | `60x8`, `bwx10`, `30s`, `10x30s`; a trailing `w` is a warm-up. 1 to 20, warm-ups first |
| `exercises[].rest` | seconds after each set, 0 to 900, optional |
| `exercises[].optional` | `true` marks the exercise as optional in the template, `false` as a must; left out, it stays as it is |
| `note` | why, shown before saving. Optional |
| `date` | `YYYY-MM-DD`, only for a workout meant for one day |

A `new` name that exists already is taken as that template when it holds exactly these exercises,
and refused when it does not. Exercises left out open as the template has them. Cardio and per-side exercises cannot be set.
Everything is checked before anything is saved: an unknown field, exercise, unit or set refuses the
whole block, and the sheet offers the reasons to copy back. The template, its progression and the
history are never changed. A new plan replaces the one still waiting.

## Analyzing it

- Compare the workout with its plan first, then with the earlier ones pasted in the same chat.
- Go up when every work set reached the top of its reps with effort to spare: the smallest step the
  exercise allows (often 2.5 kg, 1 to 2 kg for dumbbells and small lifts).
- Hold when the reps were mixed. Go down 5 to 10 % after two or three sessions that got worse.
- One bad day with a reason in the notes (sleep, pain) is not a trend. Pain means a change of
  exercise or less load, never more.
- The next workout is usually the template done longest ago. Use the exercises and ids from the last
  time it was pasted. When it never was, ask for it, or make one with `new`.
- When the app refuses a template or an exercise, the reason it copies names the ones it has.
