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
