import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const a = "00000000-0000-0000-0000-000000000001",
  b = "00000000-0000-0000-0000-000000000002";
await db.exec(
  `create role anon;create role authenticated;create schema auth;create table auth.users (id uuid primary key);insert into auth.users values ('${a}'),('${b}');create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;grant usage on schema auth to authenticated;`,
);
await db.exec(fs.readFileSync("supabase/setup.sql", "utf8"));
await db.exec(
  `set role authenticated; set test.uid='${a}';insert into studyloom_progress values ('${a}',1,'${a}','{"format":"studyloom-1"}');`,
);
const update = () =>
  db.query(
    "update studyloom_progress set revision=2 where revision=1 returning revision",
  );
assert.equal((await update()).rows.length, 1);
assert.equal((await update()).rows.length, 0);
await db.exec(`set test.uid='${b}'`);
assert.equal(
  (await db.query("select * from studyloom_progress")).rows.length,
  0,
);
assert.equal(
  (
    await db.query(
      "update studyloom_progress set revision=4 returning revision",
    )
  ).rows.length,
  0,
);
await assert.rejects(
  db.exec(
    `insert into studyloom_progress values ('${a}',1,'${a}','{"format":"studyloom-1"}')`,
  ),
  /row-level security/,
);
await db.exec("reset role;set role anon");
await assert.rejects(
  db.query("select * from studyloom_progress"),
  /permission denied/,
);
console.log("postgres policies and stale update passed");
