# Sanity Google Calendar setup

[Open Sanity](https://z26-zeke.github.io/Sanity/)

This upgrade replaces manual transfers with an optional connection to each person's primary Google calendar. The owner does steps 1–4 once. Users only do step 5. The previous Google Calendar API and calendar.events.owned permission setup stays in place.

## 1. Create private storage

1. In [Supabase SQL Editor](https://supabase.com/dashboard/project/dhpxhsxaabbxfdboinjj/sql/new) check that the project is Sanity.
2. Open **calendar.sql** in this folder using a text editor. Copy the entire file into the new query. Name the query **Sanity - Calendar storage and permissions**.
3. Click **Run** once. Expect success with no rows. Stop on any error. Do not rerun the original workspace migrations.

This adds private event links, connection status and a queue for changes. The Google credential goes into [Supabase Vault](https://supabase.com/docs/guides/database/vault). Only the backend can retrieve it. The script creates no Google events and does not replace existing workspaces.

## 2. Let the server renew Google access

1. Open [Google Auth Platform → Clients](https://console.cloud.google.com/auth/clients) in the Google project used for Sanity login. Open the existing **Web application** used by Supabase. Keep the existing redirect URL.
2. Open [Supabase Edge Function Secrets](https://supabase.com/dashboard/project/dhpxhsxaabbxfdboinjj/functions/secrets). Add **GOOGLE_CLIENT_ID** with that web application's client ID. Add **GOOGLE_CLIENT_SECRET** with its client secret. Click **Save**. If Google hides the secret, use your original secure copy. Do not disable the secret used for sign-in.
3. Keep those values out of chat, source files, screenshots and SQL. The other [server credentials](https://supabase.com/docs/guides/functions/secrets) are supplied by Supabase.

[Google offline access](https://developers.google.com/identity/protocols/oauth2/web-server) lets the server keep syncing after the browser closes. Calendar access is separate from basic sign-in. If the Google application is still in testing, include Calendar testers under [Audience](https://console.cloud.google.com/auth/audience).

## 3. Deploy the sync function

1. Open [Supabase Edge Functions](https://supabase.com/dashboard/project/dhpxhsxaabbxfdboinjj/functions). Choose **Deploy a new function → Via Editor**. Name it **calendar-sync**.
2. Replace the entire example in **index.ts** with the contents of **calendar-sync.js** from this folder. The file contains server code only. Click **Deploy function**.
3. In **calendar-sync → Details** switch **Verify JWT with legacy secret** off for this function only and save. The function checks browser sessions with Supabase Auth and workspace permissions. Background calls instead use a single-use ticket issued by the database. Do not change any other function or RLS.
4. Confirm the endpoint ends in **/functions/v1/calendar-sync**. An empty POST with an empty JSON object and no authorization should return 401.

## 4. Turn on the schedule

1. Open another [new SQL query](https://supabase.com/dashboard/project/dhpxhsxaabbxfdboinjj/sql/new). Name it **Sanity - Calendar scheduler**.
2. Paste **calendar-schedule.sql** and click **Run**. Expect a numeric job ID. This enables [scheduled function calls](https://supabase.com/docs/guides/functions/schedule-functions) using pg_cron and pg_net. The job **sanity-calendar-sync** checks for due accounts every minute, up to 25 per run. Only connected accounts generate sync requests. Usage counts toward Supabase and Google quotas.
3. Verify the job appears under Supabase Cron. If needed, pause that job to stop scheduled runs. This does not block sync triggered by an open app.
4. After completing the setup, approve publishing the updated GitHub Pages app. No credentials belong in GitHub.

## 5. Connect and check both directions after publication

1. For the first test use an account with a small calendar. In Sanity, open **Workspace → Export JSON** to save a backup. Review the primary Google calendar as well. Enabling sync includes existing scheduled items and can link unique matching titles and start times.
2. Open **Calendar → Sync Google Calendar → Enable two-way sync**. Choose the same Google account used for Sanity, allow Calendar access, then return to Sanity. Each user does this once and reconnects if Google access expires or is revoked.
3. Create a dated Sanity task called **Sync check**. Confirm one event appears on Google. Rename it there, wait about five minutes, then check the Sanity task. Delete this test item in Sanity and verify disappearance on Google. Repeat starting with a Google event and deleting it on Google.
4. Reopen **Sync Google Calendar** for the last successful sync or warnings. **Disconnect** removes the stored credential and stops future sync without erasing items. Sign-out alone does not stop sync. Disconnect before clearing or replacing a workspace if you want to preserve Google events.

## Scope and safeguards

- Sanity requests sync about two seconds after saving online. Google changes normally arrive in four to five minutes, plus the time for an open workspace to refresh. Offline edits wait until Sanity is online. Large changes run in batches of 25 writes.
- [Google event discovery](https://developers.google.com/workspace/calendar/api/v3/reference/events/list) covers the last 30 days through the next year. Older one-off events age out. Sanity sends dated items from the past 30 days onward and active routines. The connection uses the device time zone at authorization.
- Titles, dates, start/end times and supported daily, weekday, weekly and monthly series sync. Google events become tasks or routines. Task completion, goal counts, child checklists and hierarchy stay in Sanity. Timed tasks default to an hour. Attendee events, locked events, special event types, most overnight or multi-day events and individual series exceptions are skipped.
- Deleting a linked item deletes its counterpart. Removing a date in Sanity removes the event. Deleting a routine deletes the series. Google deletions preserve child tasks in Sanity. Sanity's existing delete confirmation still covers selected descendants.
- Concurrent edits to different fields can merge. Conflicting titles or times pause the affected pair until they agree. For an edit versus a deletion, review the remaining copy before deleting it or making a new independent copy. An in-progress sync can finish a Google request after disconnect.
- Local tests use simulated Google responses, an embedded PostgreSQL database with a Vault stand-in, and a browser. They do not prove live permissions, timing or OAuth configuration.

## Current production deployment

The dashboard function uses an import of calendar-sync.js pinned to Git commit 6fc37bf2a506bff366046203941da583fbb729425a9edceebc12e099d094004f. A later GitHub Pages push does not update the server function. To release a new worker, update the pinned commit in Supabase after testing the worker and publishing its source. Deploy the function and check that an unauthenticated POST returns HTTP 401.
