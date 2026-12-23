import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

test('PostgreSQL • RLS, papéis, publicação, TTL e repetição de INSERT', async () => {
  const db = new PGlite()
  try {
    await db.exec(`create role anon; create role authenticated;
      create schema auth; grant usage on schema auth to authenticated;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;`)
    const script =
      (await readFile('supabase/Evolui.sql', 'utf8')).split('-- SUPABASE REALTIME')[0] + 'commit;'
    await db.exec(script)
    await db.exec(script)
    const results = await db.exec(await readFile('supabase/verify.sql', 'utf8'))
    assert.deepEqual(results.at(-2).rows[0], {
      evolui_rls_ttl: 'OK',
      modelos_protegidos: true,
      rpc_protegida: true,
    })
    assert.equal((await db.query('select * from public.profiles')).rows.length, 0)
  } finally {
    await db.close()
  }
})
