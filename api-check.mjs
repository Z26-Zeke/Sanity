// Read-only integration checks. Supply ordinary short-lived user tokens via the environment.
import assert from "node:assert/strict";
const api = "https://dhpxhsxaabbxfdboinjj.supabase.co";
const apikey = "sb_publishable_xEAkXY9nYvlra61phhbUNQ_nt7T9-8S";
const endpoint = api + "/rest/v1/sanity_workspaces?select=revision&limit=1";
const anonymous = await fetch(endpoint, { headers: { apikey } });
assert.ok(
  [401, 403].includes(anonymous.status),
  "Expected anonymous denial, received " + anonymous.status,
);
console.log("Anonymous read denied");
for (const [variable, count] of [
  ["SANITY_OWNER_TOKEN", 1],
  ["SANITY_OTHER_TOKEN", 0],
]) {
  const token = process.env[variable];
  assert.ok(token, "Set " + variable + " using a temporary test session");
  const headers = { apikey, Authorization: "Bearer " + token };
  const user = await fetch(api + "/auth/v1/user", { headers });
  assert.equal(user.status, 200, "Session invalid");
  const result = await fetch(endpoint, { headers });
  assert.equal(result.status, 200);
  assert.equal((await result.json()).length, count);
  console.log(variable + " visibility passed");
}
