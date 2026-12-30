-- Apply once AFTER the original onrepeat_logs migration, before the web deployment.
-- No rows are rewritten. Signed-out sessions immediately lose API access.
begin;
create schema if not exists onrepeat_private;
revoke all on schema onrepeat_private from public, anon, authenticated;
grant usage on schema onrepeat_private to authenticated;

-- Use only Supabase's verified request claims. No caller-supplied owner or session IDs.
create or replace function onrepeat_private.current_member()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', u.id,
    'email', u.email,
    'guided', coalesce(u.raw_app_meta_data -> 'onrepeat_guided' = 'true'::jsonb, false),
    'expires', auth.jwt() -> 'exp'
  )
  from auth.users u
  join auth.sessions s on s.user_id = u.id
  where u.id = auth.uid()
    and s.id = nullif(auth.jwt() ->> 'session_id', '')::uuid
    and (s.not_after is null or s.not_after > now())
    and u.email_confirmed_at is not null
    and u.email is not null and u.is_anonymous is false
    and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
    and coalesce(auth.jwt() ->> 'is_anonymous','false') = 'false'
    and (auth.jwt() ->> 'exp')::bigint > extract(epoch from now())
$$;
revoke all on function onrepeat_private.current_member() from public, anon;
grant execute on function onrepeat_private.current_member() to authenticated;

-- PostgREST entry point. Keep the privileged helper out of exposed schemas.
create or replace function public.onrepeat_identity()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select onrepeat_private.current_member()
$$;
revoke all on function public.onrepeat_identity() from public, anon;
grant execute on function public.onrepeat_identity() to authenticated;

alter table public.onrepeat_logs enable row level security;
revoke all on public.onrepeat_logs from public, anon, authenticated;
grant select, insert (user_id, log), update (log) on public.onrepeat_logs to authenticated;
drop policy if exists require_current_member on public.onrepeat_logs;
-- Restrictive policies also apply if a permissive policy is added later.
create policy require_current_member on public.onrepeat_logs as restrictive
  for all to authenticated
  using (user_id = (select (onrepeat_private.current_member() ->> 'id')::uuid))
  with check (user_id = (select (onrepeat_private.current_member() ->> 'id')::uuid));
commit;
