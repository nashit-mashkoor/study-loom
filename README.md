# Studyloom

Studyloom saves the full planner to a private Supabase row for each signed-in user. Vercel hosts the React app. No server secret is needed by the app.

## Deploy with sync

1. In the previous Studyloom or Agent Studies app, use Export progress to keep a JSON backup. Keep the backup private and outside this folder.
2. Open [your Supabase SQL Editor](https://supabase.com/dashboard/project/your-project-ref/sql/new). Run [supabase/setup.sql](supabase/setup.sql) to create the progress table and its row-level access rules. The script can be run again without deleting progress.
3. For personal use, disable **Allow new users to sign up** in Authentication settings. Leave email/password sign-in enabled. In Authentication → Users → Add user, create your own account with a strong password and mark the email confirmed. Use the same account on all devices. There is no public registration or reset form in the app. Manage passwords in Supabase.
4. This build already includes the project URL and public client key in vite.config.js. No Vercel variables are needed. Never use a secret or service role key. Keep this app private and disable public registration for a personal deployment.
5. Extract the ZIP and push its contents to a private Git repository with package.json at the root. Import it at [Vercel](https://vercel.com/new) as a Vite project using Node 24. Remove any stale Supabase overrides from earlier releases.
6. Deploy. Open the production HTTPS address, sign in and wait for Synced. If the same browser already holds a local plan you can upload it on first sign-in. Otherwise use Import progress once to restore your saved JSON. This replaces the account's full library. Wait for Synced again. On your other devices simply sign in at the same URL. Do not re-import older backups there.
7. Check the deployment by adding a note, waiting for Synced, then opening the same session on your phone. The sync button refreshes immediately. Redeploy after changing environment variables.

To use a different project, override both VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in Vercel and redeploy.

## How saving works

- Changes are cached locally and sent after a short pause. Keep the app open until Synced before switching devices. Checks run when the tab regains focus, on reconnect, on manual refresh and every 20 seconds in a visible tab. Close an open task dialog to receive incoming changes.
- A page that is already open accepts edits offline. First load and authentication require network access. A pending signed-in cache retries after reconnection. Use one tab per browser profile and trusted devices. The browser cache is not encrypted. Signing out removes this app's account cache in that browser. Earlier standalone copies and downloaded backups remain separate.
- Updates include the last revision number. Concurrent changes prompt you to choose a full library. The displaced copy is offered as a download. There is no field-by-field merge. Each write transfers the whole library. This design is intended for personal study plans.
- If you see Connection failed, check the table and policies, project URL, publishable key and network. Avoid clearing local data before exporting unsynced work.

## Local development

Use Node 24 and run npm ci, npm test, then npm run dev. The default points to the configured live project. For a separate development database, set both overrides in .env.local first. Run npm run build for dist/index.html.

## Additional verification

The optional checks directory contains two isolated tests. Run npm install --no-save --package-lock=false @electric-sql/pglite then node checks/database.mjs to exercise the migration with simulated Supabase roles in a disposable PostgreSQL instance. For a browser test, install Python Playwright and its Chromium browser. From a clean local shell build a test bundle using the command below, then run python checks/browser.py. This intercepts the test endpoint and never uses a live account. Rebuild with your own environment before deploying.

```sh
VITE_SUPABASE_URL=https://mock.supabase.co VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_test npm run build
```

## Using the planner

- The AI agents example opens on first use. It combines both universities into one coordinated calendar. The same engine and course format drive every plan. The two example files are in courses/. Replace the starter import in src/store.js for a different default in a fresh browser.
- Add → New plan creates an independent course. Copy the generated prompt into an external LLM, add the source material and request, then paste JSON or open a file. Check URLs, time estimates and dependencies in the preview. Each plan has its own budget. For one shared budget generate one combined plan or use Add tasks.
- Add → Add tasks accepts a version 2 plan fragment with the active plan ID. Provide only new tasks and any new milestones or resources. Tasks follow prerequisites, keeping milestones together. Independent additions come first. The old version 1 tasks array wrapper is supported for appends.
- Add → Update plan loads the entire current config for editing. Keep the plan ID and task IDs stable. Resized or removed sessions can lose progress and notes. Export progress first. Recorded completions remain historical when prerequisites change. Milestone date overrides take priority over configured dates.
- Export config downloads only the course definition. Personal labels, dates set in the interface, notes, progress and skipped days are part of Export progress. Import progress replaces the entire library after confirmation. It accepts Studyloom backups or Agent Studies JSON progress exports. Automatic migration reads the prior local storage key on the same origin. Switching domains, devices or local filenames may require a JSON transfer.
- Use Milestones to inspect prerequisites, change start constraints and due dates, attach work links and mark an entire assignment done. Complete individual sessions through the weekly plan or Resources. Notes autosave. Use History to correct the record. Skip today moves remaining tasks. Planned time limits apply to scheduled work. Early completion can record multiple finished sessions on the same date.

## Version 2 format

See courses/sql.json for a compact example and courses/ai-agents.json for a full curriculum. The copyable prompt in Add includes field rules. IDs are lowercase slugs beginning with a letter. The top-level object includes version 2, id, title and a nonempty tasks array. Optional provider, resources, milestones and calendar apply to this plan.

- calendar.minutes is 10–480, default 90. calendar.days lists ascending weekdays 1 through 7, Monday through Sunday. The default is 1–6.
- resources maps display names to HTTP or HTTPS URLs. Only use links you trust. Config is parsed as data. No model is called by the app.
- Each task needs id, title, type, minutes and prerequisites. Dependencies reference task IDs. Forward references work. Multiple short tasks can share one day. Lectures and videos must fit one sitting. Other work is divided into roughly equal sessions up to the daily budget, each requiring the preceding part. exclusive reserves a full study day. Optional fields are description, label, phase, milestone, url and resources (an array of resource names).
- Milestones group tasks into contiguous blocks. Each needs id, kind, title and prerequisites. Each must have at least one member task. Milestone prerequisites apply to every member. Optional fields are description, label, estimates (a problem-to-minutes map), start and due (YYYY-MM-DD), buffer and final. A buffer reserves the last study day of the week when feasible. A final milestone depends on all work outside it. The planner rejects dependency cycles and contradictory block ordering.
- Limits are 1500 tasks and 4000 sessions per plan. The browser's local storage quota also applies.

## Code

src/engine.js handles validation, dependencies and scheduling. src/store.js provides config updates and legacy migration. src/Importer.jsx builds prompts and previews. src/main.jsx contains the dashboard, saved plan switcher and dialogs. engine.test.js contains regression tests.
