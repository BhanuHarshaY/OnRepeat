import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'

test('Postgres enforces ownership, denies guests and rejects stale writes',async t=>{
  const pg=new PGlite()
  t.after(()=>pg.close())
  const a='00000000-0000-4000-8000-000000000001', b='00000000-0000-4000-8000-000000000002'
  await pg.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${a}'), ('${b}');
    create function auth.uid() returns uuid language sql stable as
    $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to authenticated;
  `)
  await pg.exec(readFileSync('supabase/migrations/202612220001_onrepeat_logs.sql','utf8'))
  const as=id=>pg.exec(`set role authenticated; set request.jwt.claim.sub='${id}'`)
  const log=JSON.stringify({days:{},plans:{},unit:'kg',auto:true,updated:1})
  const insert=id=>pg.query('insert into onrepeat_logs (user_id, log) values ($1,$2) returning revision',[id,log])
  const update=id=>pg.query('update onrepeat_logs set log=$1 where user_id=$2 and revision=1 returning revision',[log,id])
  await pg.exec('set role anon')
  await assert.rejects(pg.query('select * from onrepeat_logs'),/permission denied/)
  await assert.rejects(insert(a),/permission denied/)
  await as(a)
  await assert.rejects(insert(b),/row-level security/)
  assert.equal((await insert(a)).rows[0].revision,1)
  await as(b)
  assert.equal((await pg.query('select * from onrepeat_logs')).rows.length,0)
  assert.equal((await update(a)).rows.length,0)
  await insert(b)
  await as(a)
  assert.equal((await update(a)).rows[0].revision,2)
  assert.equal((await update(a)).rows.length,0)
  await assert.rejects(pg.query('update onrepeat_logs set revision=1'),/permission denied/)
  await assert.rejects(pg.query('delete from onrepeat_logs'),/permission denied/)
  await assert.rejects(pg.query("update onrepeat_logs set log='{}'"),/check constraint/)
  assert.deepEqual((await pg.query('select user_id from onrepeat_logs')).rows,[{user_id:a}])
})
