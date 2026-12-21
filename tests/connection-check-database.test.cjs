const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require(process.env.WAREHOUSE_TEST_DEPENDENCIES
  ? path.join(process.env.WAREHOUSE_TEST_DEPENDENCIES, '@electric-sql/pglite')
  : '@electric-sql/pglite');

test('Connection check works anonymously without exposing or changing warehouse data or permissions', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid;
      $$; grant usage on schema auth to anon, authenticated;`);
    for (const file of fs.readdirSync(path.join(__dirname, '../supabase')).filter(name => /^00[1-6]-.*\.sql$/.test(name)).sort()) {
      await db.exec(fs.readFileSync(path.join(__dirname, '../supabase', file), 'utf8'));
    }
    await db.exec(`insert into public.warehouse_locations(name) values ('既有位置');
      insert into public.warehouse_materials(name,spec,stock,alert,location)
      values ('既有材料','／個',19,3,'既有位置');`);
    const tables = (await db.query(`select n.nspname as schema, c.relname as name
      from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname in ('public','warehouse_pair1','warehouse_pair2') and c.relkind='r'
      order by n.nspname,c.relname`)).rows;
    async function capture() {
      const result = {};
      for (const table of tables) {
        result[`${table.schema}.${table.name}`] = (await db.query(
          `select to_jsonb(t) as row from ${table.schema}.${table.name} t order by to_jsonb(t)::text`)).rows;
      }
      result.permissions = (await db.query(`select n.nspname,c.relname,c.relacl::text,c.relrowsecurity
        from pg_class c join pg_namespace n on n.oid=c.relnamespace
        where n.nspname in ('public','warehouse_pair1','warehouse_pair2') order by 1,2`)).rows;
      result.policies = (await db.query('select * from pg_policies order by schemaname,tablename,policyname')).rows;
      result.functions = (await db.query(`select pg_get_functiondef(p.oid) as definition,p.proacl::text
        from pg_proc p join pg_namespace n on n.oid=p.pronamespace
        where n.nspname in ('public','warehouse_pair1','warehouse_pair2')
        and p.proname like 'warehouse_%' and p.proname <> 'warehouse_connection_check'
        order by n.nspname,p.proname`)).rows;
      return result;
    }
    const before = await capture();
    await db.exec(fs.readFileSync(path.join(__dirname, '../supabase/007-connection-check.sql'), 'utf8'));
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`set role ${role}`);
      assert.equal((await db.query('select public.warehouse_connection_check() as ok')).rows[0].ok, true);
      await db.exec('reset role');
    }
    await db.exec('set role anon');
    for (const query of ['select * from public.warehouse_materials', 'select public.warehouse_snapshot()',
      'select public.warehouse_dorms()', "select public.warehouse_dorm_snapshot('pair1')",
      "select public.warehouse_mutate(null,'add_location','{}')"]) {
      await assert.rejects(db.query(query), { code: '42501' });
    }
    await db.exec('reset role');
    assert.deepEqual(await capture(), before, 'All inventory rows, table permissions, RLS policies and legacy functions stay identical');
    const fn = (await db.query(`select prosecdef,provolatile,proconfig from pg_proc
      where oid='public.warehouse_connection_check()'::regprocedure`)).rows[0];
    assert.equal(fn.prosecdef, false);
    assert.equal(fn.provolatile, 's');
    assert.deepEqual(fn.proconfig, ['search_path=""']);
  } finally {
    await db.close();
  }
});
