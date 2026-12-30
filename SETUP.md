# OnRepeat release guide

The account-only build needs a new database function. **Apply the SQL before deploying the code.** Missing configuration or a failed session check keeps the app locked.

## 1. Preserve earlier workouts

Use the existing deployed version first. On each original device, wait for **Synced**. If you logged anything without an account, export those guest workouts and use **Profile → Import device workouts** from your own account on the old version. If you used an encrypted Blob backup, restore it on the old version first. Keep a separate JSON export in a private location.

The new version reads the existing Supabase accounts and workout rows. It has no guest mode, guest import, or Blob API. Previous local and Blob data is not automatically deleted. On shared devices, clear legacy site storage only after checking your exported and synced data. The new **Restore backup** action replaces the signed-in log.

## 2. Apply the migration

1. Open the intended Supabase project and choose **SQL Editor → New query**.
2. For a brand-new database only, run [the original migration](supabase/migrations/202612220001_onrepeat_logs.sql) first. Skip this if `public.onrepeat_logs` already exists.
3. Paste all of [202612300001_private_workspaces.sql](supabase/migrations/202612300001_private_workspaces.sql) and select **Run**. The script uses a transaction. It does not rewrite existing workouts. Stop if the editor reports an error.
4. Keep the Data API enabled for `public`. Keep `onrepeat_private` and `auth` out of exposed schemas. The new function reads the current Supabase session. No service-role key is needed in the app.

## 3. Configure production authentication

- Set **Authentication → URL Configuration** to the production origin. For this deployment use `https://onrepeat-strength.vercel.app/` as the Site URL and exact allowed redirect. Remove unrelated redirects and broad wildcards. Link from the portfolio directly to this URL. The app blocks embedding.
- Enable signups and the Email provider. Enable email confirmation. Disable anonymous sign-ins. Set the server-side password minimum to 12 characters to match the sign-up form. Review [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits) before announcing the site.
- Configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) with a verified sender for external email confirmation, sign-in links and password resets. The default Supabase sender restricts delivery to team addresses. Test with an external address. Email links use PKCE and should be opened in the browser where they were requested.
- For [Google sign-in](https://supabase.com/docs/guides/auth/social-login/auth-google), copy the callback URL shown in **Supabase → Authentication → Providers → Google**. In Google Cloud create a Web application OAuth client with the deployed app origin and that callback as the authorized redirect URI. Configure the external audience for your intended users. Put the Google client ID and secret in the Supabase provider settings. Enable the provider there. Keep its secret out of Vercel and Git.
- Review the Vercel Firewall for request limits on `/api/workspace` and protect preview deployments. Configure Supabase-side limits separately because browser auth goes directly to Supabase. Review usage, unexpected signup activity and failed email deliveries after launch.

## 4. Deploy

Keep the existing production `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. If Google is ready, set `ONREPEAT_GOOGLE_ENABLED=true` in Vercel before deployment to display the button. Email works independently. Do not enter server credentials in client settings.

Use the repository root and the checked-in `vercel.json`. Remove any dashboard override for the old `public` directory. The new output directory is `dist`. A static-only host cannot run the authenticated endpoint. Push to the connected production branch. New deployments no longer use `BLOB_READ_WRITE_TOKEN`. Review access to old deployments and revoke unused tokens after any legacy backup recovery is complete.

## 5. Test before sharing

1. In a private browser, try the sample set and reset it. Confirm that the workout log and library stay hidden. Open Sign in and Create account from the introduction. Check the Privacy link and password reset flow. The signed-out workspace endpoint should return HTTP 401.
2. Register an external test account, confirm the email, and log a sample set. Wait for **Synced** and verify it appears after signing back in. Check Google separately if enabled.
3. Use a different browser profile for a second account. It should have an empty log, templates and favorites. Add a different set and confirm both accounts retain their own history.
4. Sign out and use Back. No workout should reappear. If an older installed copy opens the former UI, close and reopen it online to retire its offline cache. Avoid clearing unsynced logs.
5. Confirm your own existing history is present. If the account is already marked Guided, leave it alone.

## Optional guided account

Freestyle is the default. Only if you need to enable the weekly plan for a specific account, copy its UUID from Authentication → Users and substitute it below in the SQL Editor.

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
                       || '{"onrepeat_guided":true}'::jsonb
where id = 'YOUR-USER-UUID'::uuid
returning id, raw_app_meta_data ->> 'onrepeat_guided' as guided;
```

Expect one row. Sign out and back in. This preference confers no extra database permissions.
