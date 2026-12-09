import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("profile migration, ownership policies and column permissions", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role authenticated; create role anon;
 create schema auth;
 create table auth.users(id uuid primary key, raw_user_meta_data jsonb);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth to authenticated;`);
    await db.exec(
      await readFile("supabase/migrations/202612070001_profiles.sql", "utf8"),
    );
    const farmer = "00000000-0000-4000-8000-000000000001",
      owner = "00000000-0000-4000-8000-000000000002";
    for (const [id, role] of [
      [farmer, "farmer"],
      [owner, "owner"],
    ])
      await db.query("insert into auth.users values($1,$2)", [
        id,
        JSON.stringify({ full_name: "Demo " + role, role }),
      ]);
    await db.exec("set role anon");
    await assert.rejects(
      db.query("select * from public.profiles"),
      /permission denied/,
    );
    await db.exec("reset role; set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      farmer,
    ]);
    const result = await db.query("select role from public.profiles");
    assert.deepEqual(result.rows, [{ role: "farmer" }]);
    const changed = await db.query(
      "update public.profiles set preferred_language='mr' returning id",
    );
    assert.deepEqual(changed.rows, [{ id: farmer }]);
    const hidden = await db.query(
      "update public.profiles set full_name='Changed' where id=$1 returning id",
      [owner],
    );
    assert.equal(hidden.rows.length, 0);
    await assert.rejects(
      db.query("update public.profiles set role='owner'"),
      /permission denied/,
    );
    await assert.rejects(
      db.query("delete from public.profiles"),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});
