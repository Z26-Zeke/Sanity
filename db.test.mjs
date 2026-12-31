import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { decision, validate } from "./model.js";
test("reject corrupt graphs, unsafe fields and stale edits", () => {
  const domain = { id: 1, p: 0, t: 0, name: "Reading" };
  assert.throws(() => validate([{ ...domain, p: 1 }]));
  assert.throws(() => validate([{ ...domain, color: '" onclick="' }]));
  assert.throws(() => validate([domain, domain]));
  assert.throws(() => validate([{ ...domain, id: "1);" }]));
  assert.equal(
    decision(
      { dirty: true, revision: 2, change: "x" },
      { revision: 3, change_id: "y" },
    ),
    "conflict",
  );
  assert.equal(
    decision(
      { dirty: true, revision: 2, change: "x" },
      { revision: 3, change_id: "x" },
    ),
    "ack",
  );
});
test("RLS and revision checks in embedded PostgreSQL", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const first = "00000000-0000-4000-8000-000000000001";
  const other = "00000000-0000-4000-8000-000000000002";
  await db.exec(`create role anon; create role authenticated; create schema auth;
 create table auth.users(id uuid primary key,email text default 'owner@example.invalid',email_confirmed_at timestamptz default now());
 create table auth.identities(user_id uuid, provider text, provider_id text,identity_data jsonb);
 create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
 create function auth.jwt() returns jsonb language sql as $$select current_setting('test.jwt')::jsonb$$;
 grant usage on schema auth to authenticated;
 insert into auth.users(id) values ('${first}'),('${other}');
 insert into auth.identities values ('${first}','google','a','{"email_verified":true,"email":"owner@example.invalid"}');`);
  await db.exec(readFileSync("migration.sql", "utf8"));
  // Simulate the private beta owner's existing records without reading local enrollment data.
  await db.exec(`insert into sanity_private.members values ('${first}','a');
    insert into public.sanity_workspaces(owner_id) values ('${first}')`);
  await db.exec(readFileSync("profile.sql", "utf8"));
  await db.exec("set role anon");
  const read = () => db.query("select * from sanity_workspaces");
  const write = () =>
    db.query(
      'update sanity_workspaces set profile=\'{"mode":"dark"}\',revision=1,change_id=gen_random_uuid() returning owner_id',
    );
  await assert.rejects(read, /permission denied/);
  await assert.rejects(write, /permission denied/);
  await db.exec(
    `reset role; set role authenticated; set test.uid='${other}';set test.jwt='{"app_metadata":{"provider":"google"}}'`,
  );
  assert.equal((await read()).rows.length, 0);
  assert.equal((await write()).rows.length, 0);
  await assert.rejects(
    () => db.exec("delete from sanity_workspaces"),
    /permission denied/,
  );
  await assert.rejects(
    () => db.exec("select * from sanity_private.members"),
    /permission denied/,
  );
  await db.exec(`set test.uid='${first}'`);
  assert.equal((await write()).rows.length, 1);
  await assert.rejects(write, /Invalid revision/);
  await db.exec(`set test.jwt='{"app_metadata":{"provider":"email"}}'`);
  assert.equal((await read()).rows.length, 0);
  await db.exec("reset role");
  await db.exec(readFileSync("open-registration.sql", "utf8"));
  const register = () => db.query("select public.ensure_sanity_workspace()");
  await db.exec("set role anon");
  await assert.rejects(register, /permission denied/);
  await db.exec(`reset role; set role authenticated; set test.uid='${other}'`);
  await assert.rejects(register, /Google sign-in required/);
  await db.exec(`set test.jwt='{"app_metadata":{"provider":"google"}}'`);
  await assert.rejects(register, /Verified Google account required/);
  await db.exec(`reset role;
    update auth.users set email='beta@example.invalid' where id='${other}';
    insert into auth.identities values ('${other}','google','b','{"email_verified":false,"email":"beta@example.invalid"}');
    set role authenticated`);
  await assert.rejects(register, /Verified Google account required/);
  await db.exec(
    `reset role;update auth.identities set identity_data='{"email_verified":true,"email":"beta@example.invalid"}' where user_id='${other}';set role authenticated`,
  );
  await register();
  await register();
  const second = (await read()).rows;
  assert.equal(second.length, 1);
  assert.equal(second[0].owner_id, other);
  assert.equal(second[0].revision, 0);
  assert.deepEqual(second[0].items, []);
  assert.deepEqual(second[0].profile, {});
  assert.equal(
    (
      await db.query(
        `update sanity_workspaces set revision=2,change_id=gen_random_uuid() where owner_id='${first}' returning owner_id`,
      )
    ).rows.length,
    0,
  );
  await db.exec(`set test.uid='${first}'`);
  await register();
  const original = (await read()).rows;
  assert.equal(original.length, 1);
  assert.equal(original[0].revision, 1);
  assert.equal(original[0].profile.mode, "dark");
  assert.equal(original[0].owner_id, first);
  await db.exec(`reset role; create role service_role;create schema vault;
create table vault.secrets(id uuid primary key default gen_random_uuid(),decrypted_secret text);
create view vault.decrypted_secrets as select * from vault.secrets;
create function vault.create_secret(text) returns uuid language sql as $$ insert into vault.secrets(decrypted_secret) values ($1) returning id $$;`);
  await db.exec(readFileSync("calendar.sql", "utf8"));
  const job = async (action, fields = {}) =>
    (
      await db.query("select public.calendar_job($1,$2) as result", [
        action,
        JSON.stringify({ owner: first, ...fields }),
      ])
    ).rows[0].result;
  await db.exec("set role anon");
  await assert.rejects(() => job("start"), /permission denied/);
  await db.exec("reset role;set role authenticated");
  await assert.rejects(() => job("start"), /permission denied/);
  await db.exec("reset role;set role service_role");
  const data = { refresh: "test-refresh", zone: "UTC", subject: "a" };
  await assert.rejects(() => job("connect", { ...data, subject: "b" }));
  await job("connect", data);
  const lease = await job("start");
  assert.equal(lease.refresh, data.refresh);
  assert.equal(await job("start"), null);
  assert.equal(await job("finish", { ...lease, revision: 0 }), false);
  const retry = await job("start");
  assert.equal(
    await job("finish", {
      ...retry,
      items: [{ id: 1, t: 3, p: 0, status: 0, name: "From Google" }],
    }),
    true,
  );
  await db.exec("reset role;set role authenticated");
  assert.equal((await read()).rows[0].revision, 2);
  const status = async () =>
    (await db.query("select calendar_status() as state")).rows[0].state;
  assert.equal((await status()).connected, true);
  assert.ok(!JSON.stringify(await status()).includes(data.refresh));
  await db.exec("set test.uid='" + other + "'");
  assert.equal(await status(), null);
  await db.exec("reset role;set role service_role");
  await job("disconnect");
  assert.equal(await job("start"), null);
  await db.exec("reset role");
  assert.equal((await db.query("select * from vault.secrets")).rows.length, 0);
  await db.exec("reset role");
});
import { starter, occurs } from "./features.js";
test("starter tree and routine frequencies", () => {
  const items = starter("2027-01-31");
  validate(items);
  assert.equal(items.filter((x) => x.t === 0).length, 9);
  const routine = items.find((x) => x.t === 5);
  assert.ok(occurs(routine, "2027-02-01"));
  assert.ok(!occurs(routine, "2027-01-30"));
  routine.repeat = "Weekdays";
  assert.ok(!occurs(routine, "2027-02-06"));
  routine.repeat = "Weekly";
  assert.ok(occurs(routine, "2027-02-07"));
  routine.repeat = "Monthly";
  assert.ok(occurs(routine, "2027-02-28"));
  routine.p = 17;
  assert.throws(() => validate(items));
});
