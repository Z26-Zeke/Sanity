// Read-only integration checks. Supply ordinary short-lived user tokens via the environment.
import assert from "node:assert/strict";
const api = "https://dhpxhsxaabbxfdboinjj.supabase.co";
const apikey = "sb_publishable_xEAkXY9nYvlra61phhbUNQ_nt7T9-8S";
const endpoint =
  api + "/rest/v1/sanity_workspaces?select=owner_id,revision&limit=2";
const anonymous = await fetch(endpoint, { headers: { apikey } });
assert.ok(
  [401, 403].includes(anonymous.status),
  "Expected anonymous denial, received " + anonymous.status,
);
console.log("Anonymous read denied");
const users = new Set();
for (const variable of ["SANITY_OWNER_TOKEN", "SANITY_OTHER_TOKEN"]) {
  const token = process.env[variable];
  assert.ok(token, "Set " + variable + " using a temporary test session");
  const headers = { apikey, Authorization: "Bearer " + token };
  const user = await fetch(api + "/auth/v1/user", { headers });
  assert.equal(user.status, 200, "Session invalid");
  const result = await fetch(endpoint, { headers });
  assert.equal(result.status, 200);
  const id = (await user.json()).id;
  assert.ok(!users.has(id), "Use two distinct accounts");
  users.add(id);
  const rows = await result.json();
  assert.equal(rows.length, 1);
  assert.ok(rows[0].owner_id === id, "Cross-account data visible");
  console.log(variable + " visibility passed");
}
