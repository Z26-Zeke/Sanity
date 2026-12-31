// Supabase Edge Function: calendar-sync. This file runs on the server only.
const eventsUrl =
  "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const DAY = 86400000;
const isoDay = (date) => new Date(date).toISOString().slice(0, 10);
const addDays = (date, n) => isoDay(Date.parse(date) + n * DAY);
const datePattern = /^\d{4}-\d\d-\d\d$/;
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
function wallTime(timestamp, zone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));
  const p = Object.fromEntries(parts.map((v) => [v.type, v.value]));
  return {
    date: p.year + "-" + p.month + "-" + p.day,
    time: p.hour + ":" + p.minute,
  };
}
function repeatRule(item) {
  const n = Number(item.date.slice(-2));
  return {
    Daily: "DAILY",
    Weekly: "WEEKLY",
    Weekdays: "WEEKLY;BYDAY=MO,TU,WE,TH,FR",
    Monthly: "MONTHLY;BYMONTHDAY=" + n + ",-1;BYSETPOS=1",
  }[item.repeat];
}
function shared(item) {
  return {
    name: item.name,
    date: item.date,
    time: item.time || "",
    end: item.end || "",
    repeat: item.t === 5 ? item.repeat : "",
  };
}
function eventFields(event, zone) {
  if (
    event.locked ||
    event.organizer?.self === false ||
    event.attendees?.length ||
    event.recurringEventId ||
    event.status === "cancelled" ||
    (event.eventType && event.eventType !== "default") ||
    !event.summary?.trim()
  )
    return;
  if (!event.start || !event.end) return;
  const start = event.start.date
    ? { date: event.start.date, time: "" }
    : wallTime(event.start.dateTime, zone);
  const finish = event.end.date
    ? { date: event.end.date, time: "" }
    : wallTime(event.end.dateTime, zone);
  if (
    finish.date !== start.date &&
    !(
      finish.date === addDays(start.date, 1) &&
      (!start.time || start.time.startsWith("23:"))
    )
  )
    return;
  let repeat = "";
  if (event.recurrence?.length) {
    const rule = event.recurrence[0];
    if (event.recurrence.length !== 1) return;
    repeat = ["Daily", "Weekdays", "Weekly", "Monthly"].find(
      (value) =>
        rule === "RRULE:FREQ=" + repeatRule({ ...start, repeat: value }),
    );
    if (
      !repeat &&
      rule === "RRULE:FREQ=MONTHLY" &&
      Number(start.date.slice(-2)) <= 28
    )
      repeat = "Monthly";
    if (!repeat) return;
  }
  return {
    name: event.summary.trim().slice(0, 100),
    ...start,
    end:
      finish.date === start.date && finish.time > start.time ? finish.time : "",
    repeat,
  };
}
function googleFields(item, zone) {
  let date = item.date;
  if (!datePattern.test(date) || isoDay(date) !== date) throw Error("date");
  if (item.repeat === "Weekdays") {
    const weekday = new Date(date).getUTCDay();
    if (!weekday || weekday === 6) date = addDays(date, weekday === 6 ? 2 : 1);
  }
  const body = { summary: item.name };
  if (item.time) {
    if (
      !timePattern.test(item.time) ||
      (item.end && !timePattern.test(item.end))
    )
      throw Error("time");
    const end =
      item.end ||
      String((Number(item.time.slice(0, 2)) + 1) % 24).padStart(2, "0") +
        item.time.slice(2);
    body.start = { dateTime: date + "T" + item.time + ":00", timeZone: zone };
    body.end = {
      dateTime:
        (end <= item.time ? addDays(date, 1) : date) + "T" + end + ":00",
      timeZone: zone,
    };
  } else {
    body.start = { date };
    body.end = { date: addDays(date, 1) };
  }
  if (item.t === 5) body.recurrence = ["RRULE:FREQ=" + repeatRule(item)];
  return body;
}
const same = (a, b) =>
  ["name", "date", "time", "end", "repeat"].every((key) => a[key] === b[key]);
function domainName(item, index) {
  for (let depth = 0; item && depth < 7; depth++) {
    if (item.t === 0) return item.name;
    item = index.get(item.p);
  }
  return "";
}
function scheduled(item, index) {
  const parent = index.get(item.p);
  return (
    item.t > 0 &&
    item.date &&
    parent?.t !== 5 &&
    !(item.t === 4 && index.get(parent?.p)?.t === 5)
  );
}
function stamp(item, event, zone, index) {
  return {
    event: event.id,
    local: shared(item),
    remote: eventFields(event, zone),
    domain: domainName(item, index),
  };
}
function metadata(item, index) {
  return {
    private: {
      sanityDomain: domainName(item, index),
      sanityType: ["Domain", "Goal", "Project", "Task", "Subtask", "Routine"][
        item.t
      ],
    },
  };
}
function importedId(index) {
  let id;
  do {
    id = crypto.getRandomValues(new Uint32Array(1))[0];
  } while (!id || index.has(id));
  return id;
}
function existingId(owner, id) {
  return "5a" + owner.replaceAll("-", "") + id.toString(16);
}
function applyTime(item, fields) {
  item.date = fields.date;
  item.time = fields.time;
  item.end = fields.end;
  if (item.t === 5) item.repeat = fields.repeat;
}
export async function reconcile(job, request, now = Date.now()) {
  const { items, zone, links, owner } = job;
  const index = new Map(items.map((item) => [item.id, item]));
  const today = wallTime(now, zone).date;
  const first = addDays(today, -30),
    last = addDays(today, 366);
  const events = new Map();
  const params = new URLSearchParams({
    timeMin: first + "T00:00:00Z",
    timeMax: last + "T00:00:00Z",
    singleEvents: "false",
    maxResults: "2500",
    fields:
      "nextPageToken,items(id,etag,summary,start,end,status,recurrence,recurringEventId,eventType,locked,attendees(self),organizer(self),extendedProperties)",
  });
  do {
    const page = await request("?" + params);
    for (const event of page.items || []) events.set(event.id, event);
    if (!page.nextPageToken) break;
    params.set("pageToken", page.nextPageToken);
  } while (true);
  const linked = new Set(Object.values(links).map((link) => link.event));
  const previous = new Map(items.map((i) => [existingId(owner, i.id), i]));
  let writes = 0,
    more = false,
    skipped = 0,
    conflicts = 0;
  // Reuse event IDs from the original manual export. Match an earlier import
  // only when the title and scheduled time identify a single candidate.
  for (const event of events.values()) {
    if (linked.has(event.id)) continue;
    const fields = eventFields(event, zone);
    if (!fields) {
      skipped++;
      continue;
    }
    let item = previous.get(event.id);
    if (item && (links[item.id] || !scheduled(item, index))) continue;
    if (!item) {
      const candidates = items.filter(
        (i) =>
          !links[i.id] &&
          scheduled(i, index) &&
          i.name === fields.name &&
          i.date === fields.date &&
          (i.time || "") === fields.time &&
          (i.t === 5 ? i.repeat : "") === fields.repeat &&
          (!i.end || i.end === fields.end),
      );
      if (
        candidates.length === 1 &&
        [...events.values()].filter(
          (other) =>
            other.summary === event.summary &&
            JSON.stringify(other.start) === JSON.stringify(event.start),
        ).length === 1
      )
        item = candidates[0];
    }
    if (!item) {
      if (items.length >= 10000) {
        skipped++;
        continue;
      }
      const domain = items.find(
        (i) =>
          i.t === 0 &&
          i.name === event.extendedProperties?.private?.sanityDomain,
      );
      item = {
        id: importedId(index),
        t: fields.repeat ? 5 : 3,
        p: domain?.id || 0,
        name: fields.name,
      };
      if (item.t === 3) item.status = 0;
      applyTime(item, fields);
      items.push(item);
      index.set(item.id, item);
    }
    links[item.id] = stamp(item, event, zone, index);
    linked.add(event.id);
  }
  for (const [key, link] of Object.entries(links)) {
    const item = index.get(+key);
    let event = events.get(link.event);
    const local = item && shared(item);
    if (!event) {
      if (
        item &&
        link.local.date < first &&
        same(local, link.local) &&
        !local.repeat
      )
        continue;
      event = await request("/" + encodeURIComponent(link.event));
    }
    if (!event || event.status === "cancelled") {
      // A remote deletion must never cascade through the workspace tree.
      if (item && scheduled(item, index)) {
        if (!same(local, link.local)) {
          conflicts++;
          continue;
        }
        for (const child of items.filter((i) => i.p === item.id)) {
          child.p = item.p;
          if (child.t === 4) child.t = 3;
        }
        items.splice(items.indexOf(item), 1);
        index.delete(item.id);
      }
      delete links[key];
      continue;
    }
    const remote = eventFields(event, zone);
    if (!remote) {
      skipped++;
      continue;
    }
    if (!item || !scheduled(item, index)) {
      if (!same(remote, link.remote)) {
        conflicts++;
        continue;
      }
      if (writes >= 25) {
        more = true;
        continue;
      }
      if (
        !event.etag ||
        !(await request(
          "/" + encodeURIComponent(event.id),
          "DELETE",
          undefined,
          event.etag,
        ))
      ) {
        skipped++;
        continue;
      }
      writes++;
      delete links[key];
      continue;
    }
    if (!!remote.repeat !== (item.t === 5)) {
      skipped++;
      continue;
    }
    const changedName = local.name !== link.local.name;
    const changedWhen = !same({ ...local, name: link.local.name }, link.local);
    const googleName = remote.name !== link.remote.name;
    const googleWhen = !same(
      { ...remote, name: link.remote.name },
      link.remote,
    );
    const changedDomain = domainName(item, index) !== link.domain;
    if (
      (changedName && googleName && local.name !== remote.name) ||
      (changedWhen &&
        googleWhen &&
        !same({ ...remote, name: local.name }, local))
    ) {
      conflicts++;
      continue;
    }
    if (googleName) item.name = remote.name;
    if (googleWhen) applyTime(item, remote);
    if (
      (changedName && !googleName) ||
      (changedWhen && !googleWhen) ||
      changedDomain
    ) {
      if (event.locked || event.organizer?.self === false) {
        skipped++;
        continue;
      }
      if (writes >= 25) {
        more = true;
        continue;
      }
      const patch = {};
      if (changedWhen && !googleWhen) {
        const { summary, ...times } = googleFields(item, zone);
        Object.assign(patch, times);
      }
      if (changedName && !googleName) patch.summary = item.name;
      if (changedDomain) patch.extendedProperties = metadata(item, index);
      const updated = await request(
        "/" + encodeURIComponent(event.id),
        "PATCH",
        patch,
        event.etag,
      );
      if (!updated || !eventFields(updated, zone)) {
        skipped++;
        continue;
      }
      event = updated;
      writes++;
    }
    links[key] = stamp(item, event, zone, index);
  }
  for (const item of items) {
    if (
      links[item.id] ||
      !scheduled(item, index) ||
      (item.date < first && item.t !== 5)
    )
      continue;
    if (writes >= 25) {
      more = true;
      break;
    }
    const id = existingId(owner, item.id);
    if (events.has(id)) {
      skipped++;
      continue;
    }
    const body = {
      ...googleFields(item, zone),
      id,
      extendedProperties: metadata(item, index),
    };
    let created = await request("", "POST", body);
    if (!created) {
      // Google reserves deleted IDs. Reuse only a confirmed live event or
      // retry a previously unscheduled item with a fresh ID.
      const prior = await request("/" + id);
      if (prior && prior.status !== "cancelled") created = prior;
      else
        created = await request("", "POST", {
          ...body,
          id: crypto.randomUUID().replaceAll("-", ""),
        });
    }
    if (!created || !eventFields(created, zone)) {
      skipped++;
      continue;
    }
    writes++;
    links[item.id] = stamp(item, created, zone, index);
  }
  if (new TextEncoder().encode(JSON.stringify(items)).length > 1200000)
    throw Error("capacity");
  const notices = [];
  if (conflicts)
    notices.push(
      conflicts +
        " conflicting edits. Match the title and schedule on both calendars to resume.",
    );
  if (skipped)
    notices.push(skipped + " unsupported or restricted events skipped.");
  return { items, links, more, notice: notices.join(" ") || null };
}
const allowedOrigin = "https://z26-zeke.github.io";
const env = (name) => Deno.env.get(name);
const cors = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers":
    "authorization,apikey,x-client-info,content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const reply = (data, status = 200) =>
  Response.json(data, { status, headers: cors });
const network = (url, options = {}) =>
  fetch(url, {
    ...options,
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
async function database(action, payload) {
  const secret = env("SUPABASE_SERVICE_ROLE_KEY");
  const result = await network(
    env("SUPABASE_URL") + "/rest/v1/rpc/calendar_job",
    {
      method: "POST",
      headers: {
        apikey: secret,
        Authorization: "Bearer " + secret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ action, payload }),
    },
  );
  if (!result.ok) throw Error("database");
  return result.json();
}
async function userId(req) {
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return;
  const headers = {
    apikey: env("SUPABASE_ANON_KEY"),
    Authorization: authorization,
  };
  const who = await network(env("SUPABASE_URL") + "/auth/v1/user", { headers });
  if (!who.ok) return;
  const { id } = await who.json();
  const check = await network(
    env("SUPABASE_URL") + "/rest/v1/sanity_workspaces?select=owner_id&limit=1",
    { headers },
  );
  if (check.ok && (await check.json())[0]?.owner_id === id) return id;
}
async function access(refresh) {
  const result = await network("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refresh,
      client_id: env("GOOGLE_CLIENT_ID"),
      client_secret: env("GOOGLE_CLIENT_SECRET"),
    }),
  });
  const token = await result.json();
  if (!result.ok)
    throw Error(token.error === "invalid_grant" ? "reauthorize" : "token");
  if (!token.access_token) throw Error("token");
  return token.access_token;
}
function calendarApi(token) {
  return async (path, method = "GET", body, etag) => {
    const headers = {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    };
    if (etag) headers["If-Match"] = etag;
    const response = await network(eventsUrl + path, {
      method,
      headers,
      body: JSON.stringify(body),
    });
    if (
      method === "GET" &&
      path.startsWith("/") &&
      [404, 410].includes(response.status)
    )
      return null;
    if (method === "POST" && response.status === 409) return null;
    if (method === "DELETE" && [204, 404, 410].includes(response.status))
      return true;
    if (
      ["DELETE", "PATCH"].includes(method) &&
      [403, 404, 410, 412].includes(response.status)
    )
      return null;
    if (!response.ok)
      throw Error(response.status === 401 ? "reauthorize" : "calendar");
    return response.json();
  };
}
export async function handler(req) {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return reply({}, 405);
  let job;
  try {
    const input = await req.json();
    if (
      typeof input.ticket === "string" &&
      /^[a-f0-9-]{36}$/.test(input.ticket)
    ) {
      job = await database("scheduled", { ticket: input.ticket });
    } else {
      const owner = await userId(req);
      if (!owner) return reply({}, 401);
      if (input.action === "disconnect") {
        await database("disconnect", { owner });
        return reply({ disconnected: true });
      }
      if (input.action === "connect") {
        if (
          typeof input.refresh !== "string" ||
          input.refresh.length > 4096 ||
          !input.zone
        )
          return reply({}, 400);
        wallTime(Date.now(), input.zone);
        const token = await access(input.refresh);
        const info = await network(
          "https://openidconnect.googleapis.com/v1/userinfo",
          { headers: { Authorization: "Bearer " + token } },
        );
        if (!info.ok) return reply({}, 403);
        const { sub, email_verified } = await info.json();
        if (!sub || email_verified !== true) return reply({}, 403);
        await calendarApi(token)("?maxResults=1&fields=kind");
        await database("connect", {
          owner,
          refresh: input.refresh,
          zone: input.zone,
          subject: sub,
        });
      } else if (input.action !== "sync") return reply({}, 400);
      job = await database("start", { owner });
    }
    if (!job) return reply({ queued: true });
    const token = await access(job.refresh);
    const result = await reconcile(job, calendarApi(token));
    const saved = await database("finish", {
      owner: job.owner,
      lease: job.lease,
      revision: job.revision,
      ...result,
    });
    return reply({ synced: !!saved });
  } catch (error) {
    const expired = error.message === "reauthorize";
    if (job)
      await database(expired ? "reauthorize" : "retry", {
        owner: job.owner,
        lease: job.lease,
        notice: expired
          ? "Reconnect Google Calendar to continue."
          : "Sync interrupted. Retrying automatically.",
      }).catch(() => {});
    return reply(
      {
        error: expired
          ? "Reconnect Google Calendar."
          : "Calendar connection failed.",
      },
      503,
    );
  }
}
if (typeof Deno !== "undefined") Deno.serve(handler);
