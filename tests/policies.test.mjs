import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

test('Postgres enforces private logs, including after session revocation', async (t) => {
  const pg = new PGlite()
  t.after(() => pg.close())
  const a = '00000000-0000-4000-8000-000000000001',
    b = '00000000-0000-4000-8000-000000000002'
  const sa = '00000000-0000-4000-8000-000000000003',
    sb = '00000000-0000-4000-8000-000000000004'
  await pg.exec(`
 create role anon;create role authenticated;
 create schema auth;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz default now(),raw_app_meta_data jsonb,is_anonymous boolean default false,deleted_at timestamptz,banned_until timestamptz);
 create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id),not_after timestamptz);
 insert into auth.users(id,email,raw_app_meta_data) values ('${a}','first@example.test','{"onrepeat_guided":true}'),('${b}','second@example.test','{}');
 insert into auth.sessions values ('${sa}','${a}',null),('${sb}','${b}',null);
 create function auth.jwt() returns jsonb language sql stable as
 $$select current_setting('request.jwt.claims',true)::jsonb$$;
 create function auth.uid() returns uuid language sql stable as
 $$select (auth.jwt() ->> 'sub')::uuid$$;
 grant usage on schema auth to authenticated;`)
  const run = (file) => pg.exec(readFileSync('supabase/migrations/' + file + '.sql', 'utf8'))
  await run('202612220001_onrepeat_logs')
  const as = (id, sid, extra = {}) =>
    pg.exec(
      `set role authenticated;set request.jwt.claims='${JSON.stringify({ sub: id, session_id: sid, exp: Math.floor(Date.now() / 1000) + 3600, ...extra })}'`,
    )
  const log = JSON.stringify({ days: {}, plans: {}, unit: 'kg', auto: true, updated: 1 })
  const insert = (id) =>
    pg.query('insert into onrepeat_logs (user_id, log) values ($1,$2) returning revision', [id, log])
  const update = (id) =>
    pg.query('update onrepeat_logs set log=$1 where user_id=$2 and revision=1 returning revision', [log, id])
  const read = async () => (await pg.query('select user_id from onrepeat_logs')).rows
  const member = async () => (await pg.query('select public.onrepeat_identity() as member')).rows[0].member
  await as(a, sa)
  await insert(a)
  await pg.exec('reset role')
  await run('202612300001_private_workspaces')
  await run('202612300001_private_workspaces')
  await pg.exec('set role anon')
  await assert.rejects(read(), /permission denied/)
  await assert.rejects(insert(a), /permission denied/)
  await assert.rejects(member(), /permission denied/)
  await as(a, sa)
  assert.equal((await member()).id, a)
  assert.equal((await member()).guided, true)
  assert.deepEqual(await read(), [{ user_id: a }])
  await assert.rejects(insert(b), /row-level security/)
  await as(b, sb)
  assert.equal((await member()).guided, false)
  assert.deepEqual(await read(), [])
  assert.equal((await update(a)).rows.length, 0)
  await insert(b)
  await as(a, sa)
  assert.equal((await update(a)).rows[0].revision, 2)
  assert.equal((await update(a)).rows.length, 0)
  await assert.rejects(pg.query('update onrepeat_logs set revision=1'), /permission denied/)
  await assert.rejects(pg.query('update onrepeat_logs set user_id=$1', [b]), /permission denied/)
  await assert.rejects(pg.query('delete from onrepeat_logs'), /permission denied/)
  await assert.rejects(pg.query("update onrepeat_logs set log='{}'"), /check constraint/)
  // A permissive policy added later must not allow reading someone else's rows.
  await pg.exec(
    'reset role; create policy test_read on public.onrepeat_logs for select to authenticated using(true)',
  )
  await as(b, sb)
  assert.deepEqual(await read(), [{ user_id: b }])
  for (const claims of [{ is_anonymous: true }, { session_id: sa }, { exp: 1 }, { session_id: null }]) {
    await as(b, sb, claims)
    assert.equal(await member(), null)
    assert.deepEqual(await read(), [])
  }
  await pg.exec(
    `reset role;update auth.users set email_confirmed_at=null where id='${b}';delete from auth.sessions where id='${sa}'`,
  )
  await as(b, sb)
  assert.equal(await member(), null)
  assert.deepEqual(await read(), [])
  await as(a, sa)
  assert.equal(await member(), null)
  assert.deepEqual(await read(), [])
  assert.equal((await pg.query('update onrepeat_logs set log=$1 returning user_id', [log])).rows.length, 0)
})
