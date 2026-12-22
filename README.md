# Studyloom

Studyloom saves the full planner to a private Supabase row for each signed-in user. Vercel hosts the React app. No server secret is needed by the app.

## Automatic production deployment

[Studyloom CI and Vercel deployment](https://github.com/nashit-mashkoor/study-loom/actions/workflows/production.yml) tests and builds each branch push on Node 24. Only the latest successful main commit can deploy to production. The workflow also supports a manual run on main.

Create a [Vercel token](https://vercel.com/account/tokens) scoped to the team that owns Studyloom, with access to read aliases, project settings and domains and deploy to production. Save it as **VERCEL_TOKEN** in [GitHub Actions repository secrets](https://github.com/nashit-mashkoor/study-loom/settings/secrets/actions/new). Keep it out of Git and chat. Select **Run workflow** on **main** after saving the token.

This is the only required repository secret. The runner discovers the project and owner IDs through the Vercel API and checks that study.nashit.dev is a verified production domain for that project. If lookup fails the job stops before deploying.

The workflow uses production settings, deploys the prebuilt output, then checks the public domain for the Git commit embedded during the build. A failed domain check means the desired version could not be verified, even if Vercel accepted the deployment. Check the domain mapping and competing deployments. If Vercel also deploys through its native Git integration, use only one production deployment path to avoid races.

## Deploy with sync

1. In the previous Studyloom or Agent Studies app, use Export progress to keep a JSON backup. Keep the backup private and outside this folder.
2. Open [your Supabase SQL Editor](https://supabase.com/dashboard/projects). Run [supabase/setup.sql](supabase/setup.sql) to create the progress table and its row-level access rules. The script can be run again without deleting progress.
3. Enable email sign-in, sign-ups and email confirmation in Supabase Auth. Set Site URL to the production origin and allow the exact homepage URL including the trailing slash (https://study.nashit.dev/ for Studyloom). Both confirmation and recovery return there. For personal testing, use [Supabase’s built-in email service](https://supabase.com/docs/guides/auth/auth-smtp). It sends only to addresses on the project team. Test `/signup` with an unused team address and `/forgot-password` with a registered team address. Configure custom SMTP before offering email delivery to other users.
4. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY under the Vercel project's production environment variables. Both become public in the client bundle. Never use server secrets or passwords. The CI test build uses mock values.
5. Use Node 24 and Vite in Vercel. Configure preview deployments with a separate test project if needed.
6. Deploy. Open the production HTTPS address, sign in and wait for Synced. If the same browser already holds a local plan you can upload it on first sign-in. Otherwise use Import progress once to restore your saved JSON. This replaces the account's full library. Wait for Synced again. On your other devices simply sign in at the same URL. Do not re-import older backups there.
7. Check the deployment by adding a note, waiting for Synced, then opening the same session on your phone. The sync button refreshes immediately. Redeploy after changing environment variables.

To use a different project, override both VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in Vercel and redeploy.

## How saving works

- Changes are cached locally and sent after a short pause. Keep the app open until Synced before switching devices. Checks run when the tab regains focus, on reconnect, on manual refresh and every 20 seconds in a visible tab. Close an open task dialog to receive incoming changes.
- A page that is already open accepts edits offline. First load and authentication require network access. A pending signed-in cache retries after reconnection. Use one tab per browser profile and trusted devices. The browser cache is not encrypted. Signing out removes this app's account cache in that browser. Earlier standalone copies and downloaded backups remain separate.
- Updates include the last revision number. Concurrent changes prompt you to choose a full library. The displaced copy is offered as a download. There is no field-by-field merge. Each write transfers the whole library. This design is intended for personal study plans.
- If you see Connection failed, check the table and policies, project URL, publishable key and network. Avoid clearing local data before exporting unsynced work.

## Local development

Copy .env.example to .env.local and fill both values from a development project. Use Node 24 and run npm ci, npm test, then npm run dev. Run npm run build for dist/index.html. Production builds require explicit configuration.


## Additional verification

The optional checks directory contains two isolated tests. Run npm install --no-save --package-lock=false @electric-sql/pglite then node checks/database.mjs to exercise the migration with simulated Supabase roles in a disposable PostgreSQL instance. For a browser test, install Python Playwright and its Chromium browser. From a clean local shell build a test bundle using the command below, then run python checks/browser.py. This intercepts the test endpoint and never uses a live account. Rebuild with your own environment before deploying.

```sh
VITE_SUPABASE_URL=https://mock.supabase.co VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_test npm run build
```

## Plans, courses and progress

A plan is a calendar with its own time budget, start, skipped days and learner history. A course is reusable curriculum inside that plan. Sessions, quizzes, lectures, readings and practical work use the same task model. Assignments and projects group tasks into milestones. Course finals wait for that course. A shared final waits for everything in the plan.

- **Courses** opens each course’s schedule, links, progress, deadlines and reusable JSON export. The starter plan includes Stanford CS329Z, CMU 11-768 and a shared capstone. The original order is interleaved.
- **Add → Build plan** lets you choose courses from one or more plans, name your plan and set its study days and minutes. It creates independent copies. Selecting several courses from the same plan keeps their original sequence. Sources are combined in selection order. External prerequisites travel with a course as shared preparation. Select the shared work option to include the joint capstone too. Its prerequisites can pull in other coursework.
- **Courses → Add course** reuses a course in the active plan. Pick placement, check dates and confirm. Required prerequisites take precedence, so an entire assignment stays together. Duplicate course IDs in one plan are rejected. Duplicate task, resource and milestone identifiers are remapped in the incoming content. Identical standalone prerequisite lessons can be shared.
- **Add → Import course** accepts a standalone version 2 config and uses the active plan’s time budget. **Import plan** starts an independent plan from JSON. Both pages include an example and a prompt to copy into your external LLM. Review the links before using them. No LLM runs in Studyloom.
- **Add tasks** targets an existing course or shared work. Supply new tasks and milestones only. To express a cross-course dependency reference a task ID from the active plan. **Update plan** uses the full config and requires stable IDs. Use this to change course order or links. You can build a new plan from a subset if you want to keep the original intact.
- **Milestones**, **Resources** and **History** filter by course. Use a session to record completion, type and notes. Use the milestone dialog for personal date targets and work links.

### Google Docs notes

Choose **Overview → Plan notes → Link plan doc** to set a default, or leave it empty. Open any task and choose **Link task doc** to give it a separate document or a direct link to a heading or bookmark. All sessions of a split task use the same override. To revert, select **Edit link → Use plan doc**. The overview lists linked task documents. You can also use the built-in text notes.

**Create a Google Doc** opens Google Docs in a new tab. Paste the document link back into Studyloom. The app stores links in personal progress, including sync and backups, and excludes them from reusable configs and LLM prompts. It does not request Google Drive access, read the documents, back up their contents or change sharing permissions. Treat progress exports as private.

### Existing data and rollback

No SQL migration is required for this release. The existing Supabase row and revision checks remain unchanged. Loading the previous AI agents plan derives its course memberships from the original IDs in memory. Other flat version 2 plans appear as a single course. The view does not write an upgrade to the server on page load. Older Agent Studies backups are still supported. The original session keys stay in place.

Export progress before updating your deployment. Refresh old tabs on all devices before saving a multi-course config. Older clients cannot read the new optional fields. Export config includes definitions only. Export progress includes every plan, skipped day, note, type override, saved date and personal setting. Keep backups private.

An update is blocked when it would detach a saved session, change its duration or split count, or drop a milestone with saved settings. Keep IDs stable when changing titles. Before modifying an existing config or restoring a backup, the app requests a download of the previous library. Browser download settings can block this. Import progress is a full replacement after confirmation. Use Undo immediately or restore an exported backup if needed. To roll back the application after writing course fields, first restore a pre-upgrade backup in this version.

Run npm test for scheduling, configuration and migration checks. For the multi-course browser check use the mock build described above, then run python checks/courses.py. The tests use simulated Supabase responses.

## Version 2 format

See courses/sql.json for a compact example and courses/ai-agents.json for a full curriculum. The copyable prompt in Add includes field rules. IDs are lowercase slugs beginning with a letter. The top-level object includes version 2, id, title and a nonempty tasks array. Optional provider, resources, courses, milestones and calendar apply to this plan.

- courses is a nonempty array of objects with a unique id, title and optional provider. Each task or milestone can carry a course field referencing one of these IDs. Omit the field for shared work. Every milestone and its members must have matching ownership. Every course needs at least one task. IDs of tasks and milestones are unique across the plan. A flat file remains valid for a single course. See courses/ai-agents.json for an interleaved plan and courses/sql.json for a standalone course.

- calendar.minutes is 10–480, default 90. calendar.days lists ascending weekdays 1 through 7, Monday through Sunday. The default is 1–6.
- resources maps display names to HTTP or HTTPS URLs. Only use links you trust. Config is parsed as data. No model is called by the app.
- Each task needs id, title, type, minutes and prerequisites. Dependencies reference task IDs. Forward references work. Multiple short tasks can share one day. Lectures and videos must fit one sitting. Other work is divided into roughly equal sessions up to the daily budget, each requiring the preceding part. exclusive reserves a full study day. Optional fields are description, label, phase, milestone, url and resources (an array of resource names).
- Milestones group tasks into contiguous blocks. Each needs id, kind, title and prerequisites. Each must have at least one member task. Milestone prerequisites apply to every member. Optional fields are description, label, estimates (a problem-to-minutes map), start and due (YYYY-MM-DD), buffer and final. A buffer reserves the last study day of the week when feasible. A final milestone depends on the other tasks in its course, or on every other task when it is shared. The planner rejects dependency cycles and contradictory block ordering.
- Limits are 1500 tasks and 4000 sessions per plan. The browser's local storage quota also applies.

## Code

src/courses.js and src/CourseViews.jsx implement selection, composition and per-course views. src/engine.js handles validation, dependencies and scheduling. src/store.js provides config updates and legacy migration. src/Importer.jsx builds prompts and previews. src/main.jsx contains the dashboard, saved plan switcher and dialogs. engine.test.js contains regression tests.

## Tasks, courses and plan completion

A task is the unit of learning. A session is one scheduled piece of a task. A task counts once all its sessions and their prerequisite chains are done. Buffers never count toward requirements. The task array sets scheduling priority, with prerequisites and milestone grouping taking precedence. Use Build plan to choose whole courses or individual tasks. A selection includes prerequisite work and is labeled partial. It does not award completion of the original course or copy its manual checks. Courses are snapshots, so progress stays independent across plans.

With explicit courses, use Add → Update plan to edit requirements. A course defaults to all its own tasks. A plan defaults to every included course or selection and all shared tasks. Explicit lists replace the matching defaults. Each listed condition must be met. Checks are confirmations, such as an external exam result. Represent time-consuming activities as tasks. Optional work stays on the calendar and can continue after requirements are met.

For example, both courses here require the same final task. It is scheduled once. The plan also requires a separate confirmation.

```json
{
  "version": 2, "id": "combined", "title": "Combined training",
  "courses": [
    {"id":"a","title":"Theory","requirements":{"tasks":["watch","demo"]}},
    {"id":"b","title":"Practice","requirements":{"tasks":["read","demo"],"checks":[{"id":"exam","title":"Exam passed"}]}}
  ],
  "tasks": [
    {"id":"watch","course":"a","title":"Introduction","type":"Video","minutes":45,"prerequisites":[]},
    {"id":"read","course":"b","title":"Lab guide","type":"Reading","minutes":25,"prerequisites":[]},
    {"id":"demo","title":"Demonstration","type":"Project","minutes":150,"prerequisites":["watch","read"]}
  ],
  "requirements":{"courses":["a","b"],"tasks":[],"checks":[{"id":"submit","title":"Portfolio submitted"}]}
}
```

To count individual tasks alone, set the plan's required courses to an empty array and supply task IDs in requirements.tasks. Course selection carries course requirements. A new plan gets its own plan requirements. Keep check IDs stable in revisions.

Link a Google Doc once under Overview → Plan notes. Copy the notes outline into the document. Paste optional course or task heading links in their respective views. Task links take priority over course links, then the plan link. Removing a more specific link restores inheritance. Document links and check states are personal progress and stay out of exported course templates.

## Dashboard and availability

Dashboard shows the next seven scheduled days across enabled plans. Show more days expands the list. Configure or open a plan independently of pausing it. Existing libraries initially enable only the previously selected plan. New plans start enabled. Pausing hides future work without deleting history. The selected plan index remains separate from each plan's enabled flag.

Each schedule has its own daily budget. In Configure → Time budget, set the base minutes, individual weekday overrides and special dates. A blank weekday uses the base schedule, zero means off, and a date overrides the weekday. Skipped days are still excluded. Videos stay intact and need at least one sufficiently long recurring day. Changes that would redivide recorded sessions are rejected. The following example sets a two-hour Saturday, a shorter Wednesday and a one-time day off.

```json
{"minutes":90,"days":[1,2,3,4,5,6],"weekdays":{"3":45,"6":120},"dates":{"2027-01-01":0}}
```

Budgets add together by default. Optionally set a shared daily limit on the dashboard to rotate plans and carry excess work forward. Clear the field to disable the limit. The limit must accommodate each scheduled session. The limit controls scheduling, not retrospective entries. Single-plan previews do not include competition with other plans.

## Completion and evidence

In Plan settings select the plan, a course or a task. Set an optional manual condition, record confirmation, or require a social proof URL. In JSON, criterion is a string and proof is a boolean at each level. The plan's taskProof sets the default for all tasks. A task can override this with proof set explicitly to true or false. Course and plan proof apply only to those outcomes. Task evidence is checked at the last session, including bulk completion. Existing session history remains intact when new requirements are applied. Studyloom stores links and confirmations and does not post, fetch or independently verify social content.

Output resources include the plan Google Doc, custom named URLs and evidence. These, activation state, and the optional shared dailyLimit are in the progress backup and Supabase payload. They stay out of reusable configs. No database schema change is needed. Run checks/dashboard.py with the mock build for the multi-plan browser test.

## Personal dashboard and plan pages

The root URL and `#/dashboard` open the personal dashboard. It brings together the agenda, approaching milestones, pending confirmations, and output links across active plans. Paused plans remain in My plans so you can resume them.

Choose Open plan to visit `#/plans/<plan-id>`. Each plan has local tabs for courses, milestones, resources, history, settings, and adding content. Its home page includes a schedule editor, pause control, next session, weekly calendar, notes, outputs, and completion requirements. The settings URL is `#/plans/<plan-id>/settings`. Bookmark either URL in your own browser. Navigation does not change activation or save a new progress revision. Links resolve against the signed-in learner's library and grant no access to another account.

Run `python checks/auth.py` after the mock build to test sign-up, the email recovery flow, expired links and password changes. The test intercepts network requests and never sends email.
