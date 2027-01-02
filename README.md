# OnRepeat

OnRepeat is a private workout log for the gym. When you open an exercise, you’ll see how much you lifted last time and how it felt, right above today’s sets.

**[Try a sample set](https://onrepeat-strength.vercel.app/#example)** · [Open OnRepeat](https://onrepeat-strength.vercel.app/) 

The sample works without an account. Sign in to save your own workouts.

<p align="center">
  <img src="docs/workout-preview.jpg" width="640" alt="OnRepeat with sample data. The workout screen shows two sets at 37.5 kg after three sets at 35 kg last time. The training log shows the week and saved pull, push and leg routines.">
</p>

## Why I built it

I kept scrolling through old chats at the gym to find the weight I’d used the week before. I wanted to see it as soon as I opened the exercise.

I built the first version around my weekly plan. My brothers already had their own routines. To make it useful for them too, I added the option to start with a blank workout and pick exercises as you go.

## Logging a workout

1. **Pick your exercises.** Search 944 exercises by name, muscle group or equipment. Tap a thumbnail to see the movement, muscles worked and instructions. Star your favorites or add a custom exercise.
2. **Log each set.** Enter the reps and the weight you lifted in kg or lb. Check off the set to start the rest timer. Swipe right to finish the exercise.
3. **Save a routine.** Choose **Save as template** to keep the exercise order and rep targets. Next time, the sets start unchecked with your previous weights filled in.

On an assisted pull-up, 20 kg is how much the machine helps you. On a plate-loaded pulldown, it might be how much you put on each side. OnRepeat records that distinction along with notes like “seat 4, pad 2.”

## How it works

The browser runs plain JavaScript bundled with esbuild. Supabase handles sign-in and stores each account’s log in PostgreSQL. A [Vercel function](api/workspace.js) checks the session before serving the exercise library and images.

- **Workout history.** The [exercise card](public/app.js) looks up completed sets for the same exercise and load type. If you marked an earlier session as *Comfortable*, you can see that weight alongside the most recent one.
- **Sync across devices.** Each save includes the revision it started from. If you edit Monday on your phone and Tuesday on your laptop, the [sync code](src/log.mjs) keeps both. If both devices change Monday, you choose which version to keep in **Profile**.
- **Account isolation.** [PostgreSQL policies](supabase/migrations/202612300001_private_workspaces.sql) restrict workout reads and writes to the signed-in owner. The [database tests](tests/policies.test.mjs) run those policies against two accounts and a revoked session.

You need a connection to open OnRepeat. Wait for **Synced** before closing the tab. **History → Export** saves an unencrypted JSON file. Keep it private.

<details>
<summary><strong>Local development and tests</strong></summary>

Use Node.js 22 or newer. The [tests](tests/) use simulated Supabase requests and a local PostgreSQL database. No credentials are required.

```sh
npm ci
npm test
```

Follow the [setup guide](SETUP.md) for migrations, authentication and deployment. Export any device-only workouts before upgrading.

Copy [`.env.example`](.env.example) to `.env.local` and enter your development project URL and publishable key.

```sh
node --env-file=.env.local build.cjs
```

Serve `dist/` to preview the landing page. For signed-in workouts, run `vercel dev` from the project root with the same variables so it also serves `/api/workspace`.

Each account stores a snapshot of up to 5 MB. Restoring a backup replaces that snapshot. Privileged database administrators can read account records.

To refresh the imported exercises, download `dist/exercises.json` from Free Exercise DB and run `python3 scripts/catalog.py /path/to/exercises.json`. Preserve existing exercise IDs so older workouts still open correctly.

</details>

## Credits

The exercise library adapts [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) and adds machine-specific entries. The library includes demonstrations for 673 exercises. Each workout card has a control to switch between the animation and a still image where available. Exercises without a matching demonstration show a muscle map.

- [Movepedia](https://github.com/HediBannour/free-exercise-db-animations), TalktoFit 3D exercises, human-muscle-rig, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- © 2026 Robin Jüngerich · [Exercise Animations](https://github.com/RobinJue/free-exercise-animations) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

[Media credits and import instructions](library/CREDITS.md) · [Font license](public/font-license.txt)
