import test from "node:test";
import assert from "node:assert/strict";
import { reconcile, handler } from "./calendar-sync.js";
import { validate } from "./model.js";
function fixture() {
  const job = {
    owner: "00000000-0000-4000-8000-000000000001",
    zone: "UTC",
    links: {},
    items: [
      { id: 1, t: 0, p: 0, name: "Home" },
      { id: 2, p: 1, t: 3, status: 0, name: "Shop", date: "2027-01-02" },
    ],
  };
  const events = new Map();
  const writes = [];
  const request = async (path, method = "GET", body, tag) => {
    if (path.startsWith("?"))
      return { items: structuredClone([...events.values()]) };
    const id = path.slice(1) || body.id;
    const event = events.get(id);
    if (method === "GET") return event;
    if (method !== "POST") assert.equal(tag, event.etag);
    else assert.equal(events.has(id), false);
    writes.push(method);
    if (method === "DELETE") return events.delete(id);
    const result = { ...event, ...body, etag: "v" + writes.length };
    events.set(id, result);
    return result;
  };
  const run = async () => {
    const result = await reconcile(
      structuredClone(job),
      request,
      Date.parse("2027-01-01"),
    );
    validate(result.items);
    Object.assign(job, result);
  };
  return { job, events, writes, run };
}
const entry = {
  id: "g",
  etag: "v0",
  summary: "Walk",
  start: { date: "2027-01-02" },
  end: { date: "2027-01-03" },
};
test("creates, merges disjoint changes, pauses conflicts and deletes in both directions", async () => {
  const { job, events, writes, run } = fixture();
  events.set("g", structuredClone(entry));
  await run();
  const local = job.items.find((i) => i.name === "Walk").id;
  const id = job.links[2].event;
  assert.equal(events.get(id).extendedProperties.private.sanityDomain, "Home");
  await run();
  assert.deepEqual(writes, ["POST"]);
  assert.equal(job.items.length, 3);
  job.items[1].name = "Market";
  events.get(id).start.date = "2027-01-03";
  events.get(id).end.date = "2027-01-04";
  await run();
  assert.equal(job.items[1].date, "2027-01-03");
  assert.equal(events.get(id).summary, "Market");
  events.get(id).summary = "From Google";
  job.items[1].name = "From Sanity";
  await run();
  assert.match(job.notice, /conflicting/);
  assert.equal(events.get(id).summary, "From Google");
  job.items[1].name = "From Google";
  await run();
  job.items = job.items.filter((i) => i.id !== local);
  job.items.push({ id: 99, p: 2, t: 4, status: 0, name: "Keep me" });
  events.delete(id);
  await run();
  await run();
  assert.equal(events.size, 0);
  assert.equal(job.items.find((i) => i.id === 99).p, 1);
  assert.equal(job.items.length, 2);
  assert.equal(writes.filter((x) => x === "DELETE").length, 1);
});
test("routine and time zone, identity reuse, invitations and concurrent delete", async () => {
  const { job, events, run, writes } = fixture();
  job.zone = "America/New_York";
  events.set("g", {
    ...entry,
    start: { dateTime: "2027-01-02T15:00:00Z" },
    end: { dateTime: "2027-01-02T16:00:00Z" },
    recurrence: ["RRULE:FREQ=WEEKLY"],
  });
  events.set("invite", { ...entry, id: "invite", attendees: [{ self: true }] });
  await run();
  assert.equal(job.items.length, 3);
  assert.equal(job.items[2].time, "10:00");
  assert.equal(job.items[2].repeat, "Weekly");
  const original = job.links[2].event;
  job.links = {};
  await run();
  assert.equal(job.links[2].event, original);
  assert.equal(job.items.length, 3);
  job.items.splice(1, 1);
  events.get(original).summary = "Changed while offline";
  await run();
  assert.match(job.notice, /conflicting/);
  assert.deepEqual(writes, ["POST"]);
});
test("reject unsupported requests", async () => {
  assert.equal(
    (await handler(new Request("https://example.invalid"))).status,
    405,
  );
});
test("unauthenticated requests cannot start jobs", async () => {
  assert.equal(
    (
      await handler(
        new Request("https://example.invalid", {
          method: "POST",
          body: JSON.stringify({ action: "sync" }),
        }),
      )
    ).status,
    401,
  );
});
