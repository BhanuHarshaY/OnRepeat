# OnRepeat

A private training log for people who plan their own workouts. Pick exercises as you go, keep machine settings and repeat a saved template with fresh sets. A designated account can also use a weekly plan.

## Features

- Search 944 exercises by muscle group, equipment or common machine names. Add favorites and custom exercises.
- Track kg and lb, assistance, per-hand and per-side loads, timed work, cardio metrics, warm-ups, drop sets, RPE and RIR.
- Backfill a date, reorder exercises mid-session, set rest timers and review checked sets in history.
- Sign in with email and password, an email link or optional Google OAuth.

## Deployment

Start with [SETUP.md](SETUP.md). Apply the private workspace migration before deploying this version. An existing device-only workout log should be exported or imported into the correct account on the previous release before upgrading.

Use Node.js 22 or newer. After copying `.env.example` to `.env.local` and supplying the project's public configuration, run the following.

```sh
npm ci
npm test
node --env-file=.env.local build.cjs
```

Serve the project root with Vercel development tooling and the equivalent development variables to exercise the API. A static preview of `dist/` can show the introduction, sample workout and account forms. Use a dedicated development Supabase project. Avoid sharing production user data with previews.

## Access and storage

Visitors can read the introduction, try a fictional set, open account forms and view the privacy notice. The example runs entirely in the page and never reads or saves workout data. The Vercel function requests the caller's identity from Supabase before delivering the library or an exercise image. PostgreSQL row-level security separately restricts reads, inserts and updates to the current owner with a confirmed email and active session. Administrators with privileged database access can read account records.

The browser stores a sign-in session and buffers each user's edits in tab-scoped storage. A network connection is required to open the app. Wait for **Synced** before closing a tab or signing out. Conflicts can be resolved in Profile. JSON exports contain unencrypted personal data. Restoring an export replaces the signed-in user's log. The account snapshot limit is 5 MB.

Public source code and generic exercise data can be read by anyone with repository access. No actual workout logs, credentials or deployment secrets belong in this repository.

## Implementation

| Area | Files |
| --- | --- |
| Login, recovery, account lifecycle | [account.mjs](src/account.mjs) |
| Protected library and images | [workspace.js](api/workspace.js), [library](library/) |
| Database grants and access policies | [migrations](supabase/migrations/) |
| Workout cards and templates | [app.js](public/app.js), [training.js](public/training.js) |
| Input validation and account sync | [validation.mjs](src/validation.mjs), [replica.mjs](src/replica.mjs), [log.mjs](src/log.mjs) |
| Local tests | [tests](tests/) |

The test suite exercises the browser UI, simulated Supabase requests, a local PostgreSQL database with distinct account roles, API authorization, JSON validation and sync conflicts. Hosted provider settings and real email delivery need a separate production check.

## Exercise sources

The library includes adapted [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) data and additional machine entries. To regenerate the imported portion, download its `dist/exercises.json` and run `python3 scripts/catalog.py /path/to/exercises.json`. Review changed entries and preserve historical IDs.

The app includes 61 licensed images for 34 exercises, original movement drawings and muscle maps. A muscle map shows the target area only. See [image credits and licenses](library/CREDITS.md) and the [font license](public/font-license.txt).
