import { chromium } from "playwright-core";
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
test("login, task, goal, calendar and offline shell", async (t) => {
  let release = 1;
  const server = createServer((req, res) => {
    const file =
      req.url.split("?")[0] === "/Sanity/" ? "index.html" : req.url.slice(8);
    if (
      ![
        "index.html",
        "app.js",
        "sw.js",
        "manifest.webmanifest",
        "icon-192.png",
        "icon-512.png",
      ].includes(file)
    )
      return res.writeHead(404).end();
    res.setHeader(
      "Content-Type",
      file.endsWith("js")
        ? "text/javascript"
        : file.endsWith("html")
          ? "text/html"
          : file.endsWith("png")
            ? "image/png"
            : "application/manifest+json",
    );
    if (release === 2 && file === "sw.js")
      return res.end(
        readFileSync(file, "utf8")
          .replace("sanity-shell-", "sanity-shell-update-")
          .replace('";', '-2";'),
      );
    if (release === 2 && file === "index.html")
      return res.end(
        readFileSync(file, "utf8").replace("</title>", " v2</title>"),
      );
    res.end(readFileSync(file));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  t.after(() => browser.close());
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(8000);
  const url = "http://127.0.0.1:" + server.address().port + "/Sanity/";
  const owner = "00000000-0000-4000-8000-000000000001";
  let row = {
    owner_id: owner,
    profile: {},
    revision: 0,
    items: [
      { id: 1, t: 0, p: 0, name: "Books", color: "#5533ff" },
      { id: 2, t: 1, p: 1, name: "Read", target: 30, count: 29, unit: "books" },
      {
        id: 3,
        t: 3,
        p: 2,
        name: "<img src=x onerror=alert(1)>",
        status: 0,
        time: "",
        date: "",
      },
    ],
  };
  let registrations = 0;
  await page.route("https://*.supabase.co/**", async (route) => {
    const req = route.request();
    if (req.url().includes("/auth/v1/token"))
      return route.fulfill({
        json: {
          access_token: "mock",
          refresh_token: "mock",
          expires_in: 3600,
          token_type: "bearer",
          provider_token: "test-calendar",
          user: { id: owner },
        },
      });
    if (req.url().endsWith("/rpc/ensure_sanity_workspace")) {
      registrations++;
      return route.fulfill({ status: 204 });
    }
    if (!registrations) return route.fulfill({ json: [] });
    if (req.method() === "PATCH") row = { ...row, ...req.postDataJSON() };
    await route.fulfill({ json: req.method() === "GET" ? [row] : row });
  });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.goto(url);
  await page.getByText("Continue with Google").waitFor();
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    const card = await page.locator(".welcome").boundingBox();
    assert.ok(Math.abs(card.x + card.width / 2 - width / 2) < 1);
    assert.ok(Math.abs(card.y + card.height / 2 - 425) < 1);
  }
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.evaluate(
    (id) =>
      localStorage.setItem(
        "sanity-auth-v1",
        JSON.stringify({
          access_token: "mock",
          refresh_token: "mock",
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user: { id },
        }),
      ),
    owner,
  );
  await page.reload();
  await click("Skip tour");
  await click("Increase");
  await page.getByText(/Completed · 30/).waitFor();
  await click("Decrease");
  await click("Tasks");
  assert.equal(await page.locator("article img").count(), 0);
  await click("Toggle completion");
  await click("Calendar");
  for (const mode of ["Year", "Month", "Day", "Week"]) await click(mode);
  await click("Goals");
  await page.getByText(/29 \/ 30/).waitFor();
  await click("New item");
  await page.locator("input[name=title]").fill("New goal");
  await click("Save goal");
  await page.getByText("Synced", { exact: true }).waitFor();
  assert.ok(row.items.some((item) => item.name === "New goal"));
  await click("Dashboard");
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 860 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }

  await click("Profile and appearance");
  await click("Dark");
  await click("Teal");
  await page
    .locator("#preferences input[type=file]")
    .setInputFiles("icon-512.png");
  await page.getByText("Photo ready to save").waitFor();
  await click("Save changes");
  await page.getByText("Synced", { exact: true }).waitFor();
  assert.equal(row.profile.mode, "dark");
  assert.equal(row.profile.accent, "#008577");
  await page.reload();
  await page.locator(".profile img").waitFor();
  const circle = await page.locator(".profile .avatar").boundingBox();
  assert.equal(circle.width, circle.height);
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  await click("Profile and appearance");
  await click("Light");
  await click("Cancel");
  await page.waitForFunction(
    () => document.documentElement.dataset.theme === "dark",
  );
  await click("Profile and appearance");
  await click("System");
  await page.emulateMedia({ colorScheme: "light" });
  await page.waitForFunction(
    () => document.documentElement.dataset.theme === "light",
  );
  await page.setViewportSize({ width: 390, height: 730 });
  assert.ok(
    await page
      .locator("dialog")
      .evaluate((d) => d.scrollWidth <= d.clientWidth),
  );
  await page.setViewportSize({ width: 1440, height: 860 });
  await click("Remove");
  await click("Save changes");
  await page.getByText("Synced", { exact: true }).waitFor();
  assert.equal(row.profile.photo, "");
  await click("Tasks");
  await click("New item");
  await page.locator("input[name=title]").fill("Morning walk");
  await page.locator("input[name=date]").fill("2027-01-01");
  await page.locator("input[name=time]").fill("08:00");
  await click("Save task");
  await page.getByText("Synced", { exact: true }).waitFor();
  await click("Routines");
  await click("New item");
  await page.locator("[name=title]").fill("Weekly routine");
  await page.locator("[name=parent]").selectOption("2");
  await page.locator("[name=date]").fill("2027-01-02");
  await page.locator("[name=repeat]").selectOption("Weekly");
  await click("Save routine");
  await page.getByText("Synced", { exact: true }).waitFor();
  const routine = row.items.find((x) => x.name === "Weekly routine");
  assert.equal(routine.p, 2);
  await page.getByLabel("Routine date").fill("2027-01-02");
  await page
    .getByRole("button", { name: /Add task/ })
    .first()
    .click();
  await page.locator("[name=title]").fill("Stretch");
  await click("Save task");
  await page.getByText("Synced", { exact: true }).waitFor();
  await click("Toggle completion");
  await page.getByText("Synced", { exact: true }).waitFor();
  assert.equal(
    row.items.find((x) => x.name === "Stretch").history["2027-01-02"],
    2,
  );
  await page.getByLabel("Routine date").fill("2027-01-09");
  assert.equal(await page.locator("article .check.done").count(), 0);
  await page.getByLabel("Routine date").fill("2027-01-02");
  assert.equal(await page.locator("article .check.done").count(), 1);

  await click("Calendar");
  await click("Google Calendar");
  await page.locator("#connectCalendar").waitFor();
  await page.keyboard.press("Escape");
  await page.evaluate((id) => {
    sessionStorage.setItem(
      "sanity-calendar-connect",
      JSON.stringify({ owner: id, at: Date.now(), selected: "2027-01-01" }),
    );
    localStorage.setItem(
      "sanity-auth-v1-code-verifier",
      JSON.stringify("test"),
    );
  }, owner);
  await page.route("https://www.googleapis.com/**", async (route) => {
    assert.equal(
      route.request().headers().authorization,
      "Bearer test-calendar",
    );
    if (route.request().method() === "POST") {
      exported = route.request().postDataJSON();
      return route.fulfill({ json: exported });
    }
    await route.fulfill({
      json: {
        items: [
          {
            id: "abc",
            summary: "Lunch",
            start: { date: "2027-01-02" },
            end: { date: "2027-01-03" },
          },
        ],
      },
    });
  });
  let exported;
  await page.goto(url + "?code=mock");
  await click("Send to Google");
  await page.getByText("Done", { exact: true }).last().waitFor();
  assert.equal(exported.summary, "Morning walk");
  assert.equal(
    await page.evaluate(() =>
      localStorage.getItem("sanity-auth-v1").includes("test-calendar"),
    ),
    false,
  );

  await page
    .locator("#calendarList .between")
    .filter({ hasText: "Weekly routine" })
    .getByRole("button")
    .click();
  await page
    .locator("#calendarList .between")
    .filter({ hasText: "Weekly routine" })
    .getByText("Done")
    .waitFor();
  assert.equal(exported.recurrence[0], "RRULE:FREQ=WEEKLY");
  assert.equal(exported.extendedProperties.private.sanityDomain, "Books");
  await page.locator("#destination").selectOption("1");
  await click("Import");
  await page.getByText("Synced", { exact: true }).waitFor();
  assert.ok(row.items.some((i) => i.name === "Lunch" && i.p === 1));
  await click("Dashboard");
  const second = await page.context().newPage();
  await second.goto(url);
  await second.getByText("Use Sanity here").waitFor();
  await page.getByRole("button", { name: "New item" }).click();
  release = 2;
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    await reg.update();
  });
  await page.waitForFunction(async () =>
    (await caches.keys()).some((k) => k.endsWith("-2")),
  );
  await page.locator("dialog[open]").waitFor();
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.title.endsWith("v2"));
  await page.getByText("Synced", { exact: true }).waitFor();

  await second.close();

  await page.context().setOffline(true);
  await page.reload();
  await click("Increase");
  await page.reload();
  await page.getByText(/Completed · 30/).waitFor();
  await page.context().setOffline(false);
  await page.getByText("Synced", { exact: true }).waitFor();
  assert.equal(row.items[1].count, 30);
  const cached = await page.evaluate(async () =>
    Promise.all(
      (await caches.keys()).map(async (k) =>
        (await (await caches.open(k)).keys()).map((r) => r.url),
      ),
    ),
  );
  assert.equal(cached.flat().length, 5);
  assert.ok(
    cached.flat().every((path) => path.startsWith(url) && !path.includes("?")),
  );
  await click("Workspace settings");
  await click("Sign out");
  await page.getByText("Continue with Google").waitFor();
  assert.equal(
    await page.evaluate(() => localStorage.getItem("sanity-auth-v1")),
    null,
  );
  assert.equal(registrations, 1);

  row = { owner_id: owner, items: [], revision: 0, profile: {} };
  await page.evaluate(
    (id) =>
      localStorage.setItem(
        "sanity-auth-v1",
        JSON.stringify({
          access_token: "mock",
          refresh_token: "mock",
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user: { id },
        }),
      ),
    owner,
  );
  await page.reload();
  await page.getByText("Synced", { exact: true }).waitFor();
  assert.equal(row.items.filter((x) => x.t === 0).length, 9);
  assert.ok(row.items.some((x) => x.name === "Get started with Sanity"));
  assert.deepEqual(errors, []);
});
