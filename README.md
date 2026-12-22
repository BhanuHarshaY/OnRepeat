# OnRepeat

A workout log with exercise demos, set tracking, a session clock, rest timers and a weekly plan. The app runs in the browser and saves workouts locally. Encrypted backups to a private Vercel Blob store are optional.

## Local preview

Use Node.js 22 or newer. From the repository root, run the following commands.

```sh
npm ci
npm run build
python3 -m http.server 8080 --bind 127.0.0.1 --directory public
```

Open [localhost](http://127.0.0.1:8080). This static preview supports local logging. Cloud backups require the Vercel function. Rebuild after changing the service worker or photo list.

## Deployment

Deploy from the repository root. Vercel reads the build command and output directory from `vercel.json`. The build fetches exercise photos from [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) and generates the offline cache. A private Vercel Blob store supplies the server-side `BLOB_READ_WRITE_TOKEN` for `api/backup.js`. Keep this token out of Git and browser code.

## Keeping workout history

Browser storage belongs to the current site and device. Export a JSON copy in Settings before switching domains or browsers. Restore it on the new site, or use your recovery code if you previously enabled cloud backup. Keep workout exports and recovery codes private.

The legacy storage keys and backup namespace in `public/app.js` and `public/sync.js` preserve existing logs and recovery codes.

## Supabase account sync

Email sign-in, account storage and sync are optional. Without Supabase configuration, the app uses the existing device log and optional Vercel Blob backup.

1. In the intended Supabase project, run [the migration](supabase/migrations/202612220001_onrepeat_logs.sql) once in the SQL Editor, or apply it with your normal Supabase migration workflow. Keep the Data API enabled for the public schema.
2. Under Authentication, enable email sign-in. Allow new users for the first sign-in, or invite your account first. Under URL Configuration, set Site URL and allow the exact deployed URL, including its trailing slash. For the original production site use `https://cadence-workouts-pi.vercel.app/`. Add `http://127.0.0.1:8080/` only if testing locally.
3. Use the default magic link email, or add `{{ .Token }}` to the Magic Link email template so a code can be entered inside the installed app. For a personal site, you can disable new signups after registering.
4. Configure `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in Vercel for the intended environment. Use the project URL and public client key from Supabase. Keep secret keys, service-role keys and database credentials out of these variables. The build embeds these two public values in the browser bundle.
5. Deploy the commit again after configuring variables. Check Settings → Account & sync. For a local test use `node --env-file=.env.local build.cjs` before starting the preview server. The build accepts a legacy anon key via `SUPABASE_ANON_KEY` if there is no publishable key.

### First sign-in and data handling

Export a copy in Settings on the original device first. Sign in on that device, then choose **Import device workouts**. Missing dates copy into your account. Existing dates are skipped. The original guest data remains on that device, including after sign-out. You can restore encrypted Blob backups in guest mode before importing. A JSON file restore while signed in replaces the account log, so use the import button for merging.

Account data is stored as one JSONB snapshot per user with row-level security. Unlike the separate encrypted Blob backup, this snapshot is readable by project administrators. Synced logs are cached in the browser to support offline edits. Sign-out clears a clean account cache. If you choose to sign out with pending edits, the queue remains on that device until the next sign-in. Export before clearing site data.

Edits sync after a short pause, on reconnect and when returning to the app. Foreground devices also check every minute. Different dates merge. If the same date changed on both devices, export a copy before selecting which version to keep. Use one tab per device while logging.

### Verification

Run `npm ci`, `npm test`, then `npm run build`. Tests use an isolated PostgreSQL database and simulated Supabase HTTP responses. No hosted credentials are needed. For a hosted check, use sample data in a test account, verify a second browser receives the workout, make one edit offline, reconnect and check that another account cannot see the log.
