# Enable accounts on OnRepeat

Use your own Supabase project for this deployment. You can complete these steps without sharing credentials. Existing installations with the `onrepeat_logs` table can keep their current database and Vercel variables.

## 1. Check the project

- Export your log in Settings before updating. Keep the export private.
- For a fresh project only, apply [the account migration](supabase/migrations/202612220001_onrepeat_logs.sql) once in the Supabase SQL Editor. If the table already exists, skip this step.
- Use `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in the Vercel project’s Production environment. These two values are built into the browser app. Never use database credentials, a secret key, or a service-role key here. Vercel needs a new deployment after variable changes.
- In **Authentication → URL Configuration**, set the Site URL and add the exact production URL to the redirect allowlist. The existing site uses `https://onrepeat-strength.vercel.app/`. Use your own origin for a fork.
- Enable new user signups. A public URL with open registration allows anyone to register. Each user sees their own account log.

## 2. Google

1. In Supabase **Authentication → Sign In / Providers → Google**, copy the callback URL. It normally ends in `/auth/v1/callback`.
2. In [Google Cloud](https://console.cloud.google.com/auth/clients), configure OAuth consent and create a **Web application** client. Use the app origin (`https://onrepeat-strength.vercel.app` for this deployment) as an authorized JavaScript origin. Paste the Supabase callback URL into **Authorized redirect URIs**.
3. Save the client ID and client secret in the Supabase Google provider settings and enable the provider. Keep the client secret there. For a testing audience, add your testers in Google Cloud. To accept anyone, configure the appropriate external audience and publishing status.
4. After deploying, test **Sign in → Continue with Google** from the deployed site. Confirm the browser returns to the same site and Profile shows the intended account.

[Supabase Google setup](https://supabase.com/docs/guides/auth/social-login/auth-google)

## 3. Email and password

Enable the Email provider and keep email confirmation enabled. Configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) in Supabase Authentication for confirmation, password recovery and optional email links. Supabase’s default sender restricts delivery to team addresses. Use a sender address verified by your mail provider. Keep SMTP credentials in Supabase. Test with an address outside the project team.

A person who originally used a magic link can continue using the link or use **Forgot password?** to set a password. If your email template includes `{{ .Token }}`, the app can also accept the email code.

## 4. Keep one account on the guided plan

Sign in to the account you already use. Open **Supabase → Authentication → Users** and copy its user ID. In the SQL Editor replace the placeholder with that UUID and run this once. The query changes just the selected account’s display preference, preserving existing metadata and workout history.

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
                       || '{"onrepeat_guided":true}'::jsonb
where id = 'YOUR-USER-UUID'::uuid
returning id, raw_app_meta_data ->> 'onrepeat_guided' as guided;
```

Expect one row with `true`. Wait for the app to show **Synced**, then sign out and back in. Profile should say **Guided**. New accounts default to **Freestyle**. Changing the flag to false stops the repeating plan on untouched days. Logged sessions remain intact. This preference gives no extra database access.

## 5. Verify before sharing

- From the original device, check the account history first. If you have separate local workouts, choose **Profile → Import device workouts** only for the correct account. Import adds missing dates and library entries. Existing dates stay unchanged. A JSON restore replaces the current log.
- Use a second browser and a different account. Confirm its workout starts empty and the first account’s history is absent. Add a sample exercise, wait for **Synced**, sign out and back in, and check that the workout persists.
- Verify the deployed app’s password reset link and Google redirect. Check that a logged-out device log stays separate. For shared devices, avoid guest logging and sign out only once changes are synced.
- If an installed copy still shows the old interface, reload it online and reopen it after the updated offline cache installs. Avoid clearing site data with unsynced workouts.
