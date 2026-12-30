# Sanity calendar setup

## 1. Enable Calendar access in Google Cloud

Purpose: authorize a separate, optional Google permission when a person connects Calendar. The initial Google sign-in stays basic. This release uses the existing Supabase Google OAuth client.

1. In [Calendar API](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com) select the same Google Cloud project as Sanity login. Click **Enable**, or check that it already says **Manage**.
2. Open [Google Auth Platform > Data Access](https://console.cloud.google.com/auth/scopes). Click **Add or remove scopes**, search for calendar.events.owned and select **https://www.googleapis.com/auth/calendar.events.owned**. Click **Update** and **Save**. This Google permission allows event changes and deletion on owned calendars. Sanity uses the primary calendar and provides import, create and update only.
3. In [Audience](https://console.cloud.google.com/auth/audience), add each Calendar tester under **Test users** if in Testing. The basic sign-in exception does not cover this Calendar scope. Follow Google's verification requirements before a broad rollout. No new client secret is needed. Keep the existing Supabase callback.
4. Success means the Calendar API is enabled and the scope appears in Data Access. Approving Calendar access is optional for each user.

## 2. Connect and use Google Calendar

1. Open [Sanity](https://z26-zeke.github.io/Sanity/), sign in and wait for **Synced**. Open **Calendar > Google Calendar > Connect Google Calendar**. Select the same Google account and approve event access.
2. The list covers 31 days starting at the selected date. Select Task, Routine, Project or Goal, choose a parent and click **Import**. For a recurring Google series, select one occurrence and set the desired repeat pattern when saving the routine. Tasks assigned to routines follow their routine schedule. Multi-day events use the start date. A task with a start time and no end exports as one hour. Undated tasks stay in Sanity.
3. **Send to Google** creates an event or a recurring series for a routine. Exported items carry their type and domain as private Google event metadata. Updating a series changes the whole series. **Update Google** confirms changes to an existing export in the selected range. Check the primary calendar for the result. Edits and deletions do not propagate automatically. Imported copies are independent, so avoid exporting them back as duplicates.
4. **Disconnect** forgets the current Calendar token. It lives only in memory. Reload, expiration or sign-out requires reconnecting. Manage Google's persistent grant at https://myaccount.google.com/connections .
