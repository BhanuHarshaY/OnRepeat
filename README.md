# OnRepeat

A mobile-first workout log for people who already know what they want to train. Pick a date, add several exercises, and record sets as you go. A saved template can start the next session without carrying over completed sets.

## Training

- **Freestyle by default.** New users start with an empty day. One designated account can keep the original weekly plan and swap unedited days.
- **944 built-in entries.** Search by name, common machine labels, muscle group or equipment. Save favorites, revisit recent lifts, or create a private exercise. Coverage varies by gym.
- **Set tracking.** Use kg or lb, per-hand and per-side weight, assistance, bodyweight, added load, timed work and cardio. Tap a set number for warm-up, drop or failure sets, RPE, RIR and cardio metrics. Tap the exercise settings for rest timing and machine notes.
- **Workout cards.** Swipe between exercises, check individual sets, adjust order or add exercises mid-session. Previous loads are drawn from earlier checked sets with the same load type. Finishing saves checked sets to the history view.
- **History and templates.** Tap the date to backfill a session. Reopen a finished workout before editing. Home shows saved templates and lets you repeat the last session with checked sets.
- **Accounts.** Sign in with Google, email and password, or a link or code. Guest logs stay on the device unless you explicitly import them.

## Run locally

Use Node.js 22 or newer and Python 3.

```sh
npm ci
npm test
npm run build
python3 -m http.server 8080 --bind 127.0.0.1 --directory public
```

Open [the local preview](http://127.0.0.1:8080). Without Supabase variables the build uses device storage. For a local account test, copy `.env.example` to `.env.local`, fill in both public values and run `node --env-file=.env.local build.cjs`. Allow the exact local URL in Supabase for redirect tests. Never commit the local environment file.

## Deployment and privacy

Follow [the account setup guide](SETUP.md) for Supabase and Google. Vercel builds the repository root and serves `public/`. Offline support uses a versioned service worker on HTTPS. The optional legacy device backup uses a private Vercel Blob store with a server-only `BLOB_READ_WRITE_TOKEN`. It requires the Vercel function and is separate from account sync.

Each Supabase user owns a JSONB workout snapshot protected by row-level security. Project administrators can read these records. The browser caches account edits and retries sync on reconnect. Signing out clears a clean account cache. Unsent edits stay on the device until the next login. Guest data remains available after logout. Use one tab per device while logging.

Edits to different dates and distinct library entries merge. Conflicting edits require a choice in Profile. Export before resolving conflicts or changing domains. Exports include workout history and notes in plain text. The current account snapshot limit is 5 MB.

## Code map

| Area | Source |
| --- | --- |
| Workout cards and timers | [app.js](public/app.js) |
| Library, templates and set settings | [training.js](public/training.js) |
| Exercise definitions and aliases | [exercises.js](public/exercises.js) |
| Movement drawings and muscle diagrams | [art.js](public/art.js) |
| Account UI and Supabase Auth | [account.mjs](src/account.mjs) |
| Offline sync and merge rules | [replica.mjs](src/replica.mjs), [log.mjs](src/log.mjs) |
| PostgreSQL ownership policies | [migration](supabase/migrations/202612220001_onrepeat_logs.sql) |

Tests cover workout interaction, account switching, simulated Supabase requests, PostgreSQL access policies, offline edits and merge conflicts. Live provider configuration requires a separate hosted check.

## Exercise sources

The checked-in catalog includes adapted [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) data and additional machine entries. To regenerate the imported portion, download that project's `dist/exercises.json` and run `python3 scripts/catalog.py /path/to/exercises.json`. Review the diff and preserve stable IDs used in earlier logs. No external media fetch is needed during a normal build.

The app includes 61 licensed images for 34 exercises, original movement drawings and general muscle maps. A muscle map shows the target area only. It does not illustrate technique. See [image credits and licenses](public/CREDITS.md) and [font license](public/font-license.txt).
