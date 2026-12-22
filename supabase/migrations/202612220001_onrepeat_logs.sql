begin;
-- One consistent snapshot per account. Revision protects against stale offline writes.
create table public.onrepeat_logs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 1 check (revision > 0),
  log jsonb not null check (
    jsonb_typeof(log) = 'object' and log ?& array['days','plans','unit','auto','updated']
    and jsonb_typeof(log->'days') = 'object' and jsonb_typeof(log->'plans') = 'object'
    and jsonb_typeof(log->'auto') = 'boolean' and jsonb_typeof(log->'updated') = 'number'
    and log->>'unit' in ('kg','lb') and octet_length(log::text) <= 5000000
  ),
  updated_at timestamptz not null default now()
);
alter table public.onrepeat_logs enable row level security;
revoke all on public.onrepeat_logs from public, anon, authenticated;
grant select, insert (user_id, log), update (log) on public.onrepeat_logs to authenticated;
create policy read_own_log on public.onrepeat_logs for select to authenticated
  using ((select auth.uid()) = user_id);
create policy insert_own_log on public.onrepeat_logs for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy update_own_log on public.onrepeat_logs for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create function public.onrepeat_revision() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  new.updated_at := now();
  return new;
end;
$$;
revoke execute on function public.onrepeat_revision() from public, anon, authenticated;
create trigger advance_revision before update on public.onrepeat_logs
  for each row execute function public.onrepeat_revision();
commit;
