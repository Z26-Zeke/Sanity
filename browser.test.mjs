import { chromium } from "playwright-core";
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
test("login, task, goal, calendar and offline shell", async (t) => {
  const server = createServer((req, res) => {
    const file = req.url === "/Sanity/" ? "index.html" : req.url.slice(8);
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
    res.end(readFileSync(file));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(5000);
  const url = "http://127.0.0.1:" + server.address().port + "/Sanity/";
  const owner = "00000000-0000-4000-8000-000000000001";
  let row = {
    owner_id: owner,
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
  assert.deepEqual(errors, []);
});
