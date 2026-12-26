# Running and changing Internify

## Settings

On Vercel these live in Project → Settings → Environment Variables. On your computer, put them in `.env.local`, which is never uploaded. Everything is optional for local work.

| Setting | What it is |
|---|---|
| `DATABASE_URL` | Postgres. Tables are created on first use. |
| `AUTH_SECRET` | 24 or more random characters. Changing it signs everyone out and ends role alerts until people open the app again. |
| `SMTP_USER`, `SMTP_PASS` | Mailbox that sends the sign-in codes |
| `ADMIN_EMAILS` | Who can open `/review` |
| `SITE_URL` | Address used in emails |
| `FEED_SOURCES` | Private. Never write its value in the code, a test, a commit or an issue. |
| `GROQ_API_KEY` | Switches on the deeper AI check. Without it the button is hidden. |
| `AI_PER_STUDENT`, `AI_PER_DAY` | Limits for that check, 10 and 150 by default. 0 turns it off. |

## Going live

Every push to `main` goes live on Vercel in about half a minute. Run `npm test` and `npm run build` first. A push to any other branch makes a private preview, which never sends alerts.

## Security rules to keep

- Never list a referrer or show a student's details without the `LISTED` check in `server/referrals.js`.
- Quote people's words in emails only through `quoted()`, which removes links.
- Raise `SCHEMA_VERSION` in `server/db.js` when tables change, and keep changes compatible with the live version.
- The Content-Security-Policy in `vercel.json` refuses inline scripts and other sites. Add an address there only when a feature needs it.
- `anonymous()` in `server/feed.js` removes every trace of where a role was found. Nothing may skip it.

## Speed rules to keep

- The job list starts loading in `index.html`, together with the app, and is part of the first drawing.
- Live roles and Programs hold long lists, so `src/App.tsx` keeps them ready in the background. A page kept this way must follow later changes of its address.
- Rows outside the screen are skipped by the browser (`content-visibility` in `src/index.css`), and `RoleRow` is drawn again only when its own role changes.
- `dev/sw.js` opens the saved copy first. A new version is fetched in the background and shown at once only when nothing was touched yet (`src/main.tsx`).
- Files in `/assets/` have a new name in every version, so browsers may keep them for a year.

## Roles

- A role leaves when it is marked closed, passes its last date, disappears from its employer's list, or answers "gone" twice in a row. Nothing stays longer than 90 days.
- An opening found more than once is shown once, with the details joined.

## Alerts

- Something must open `/api/jobs?check=1` every few minutes, so that new roles are found when nobody is on the site. The schedule in `.github/workflows` often runs hours late, so it is only the spare for an outside timer.
- One message per device at most every 10 minutes, none from 22:00 to 08:00 India time. A message that could not be delivered is sent again next time.
- An unclear title or an unstated batch is always sent. Only the live site sends alerts, never a preview.

## Referrals

- The email domain decides an employee's company, from `server/companies.js`. A domain that is not in the list stays hidden until an admin approves it at `/review`.
- The check lapses after 90 days. Three reports take someone off the list until an admin has looked. Blocks survive deleting the account.
- A student can have 3 unanswered requests, send 8 a day, and ask one person twice a week. Their email is shown only after the referrer accepts.

## Tracker

- The backup is off until someone turns it on. `server/merge.js` joins two copies: the newest change to each role wins, and removed roles are remembered for 180 days so an old copy cannot bring them back.
- Reminders need alerts, not an account.

## Trust, plans and results

- `server/about.js` answers `/api/role`. "Checked open" uses `openings.open_at`, which is set only when the page itself said it is open.
- Reports only warn, from 3 students on. A "closed" report makes the page be checked again soon. Only an admin can take a role off the list, at `/review`.
- One device counts once, and one network cannot reach the number alone. What students heard back is shown from 5 answers on, for the whole company.
- `server/plan.js` writes each "Get ready" plan once for everyone: one at a time, at most 60 a day, the newest role first. Topics must quote the job page. Without AI the app shows a simpler plan from fixed rules. Raise `PLAN_RULES` when the instructions change.
- `/r/<role>` and `/b/<year>` are the links people share. The server gives chat apps a preview, and the app opens the role or batch itself.

## Fit check

- `shared/fit.js` holds the rules. To teach it a new skill, add one row there and a line in `tests/fit.test.js`.
- The server turns a job page into short facts that every visitor can share. A site that does not allow automated reading is never opened: the student pastes the text instead.
- `server/fit.js` reads each opening's page once and keeps those facts in the `needs` table: 12 pages a round, the newest first. Raise `RULES` there when `readJob` changes.
- `shared/rate.js` gives the fit of one role. The list (`src/lib/match.ts`), the full check and the alerts all use it, and it runs only on the device. For alerts the page leaves the skills, not the resume, in the `me-1` cache for `dev/sw.js`.
- The AI check sends a resume only when a signed-in student asks, and neither stores nor logs it. A quote that is not in the resume is dropped, and the fixed rules decide batch, marks and degree.

## Logos

`public/logos/c/` holds logos checked by eye, listed in `server/tiles.js`. For any other company, `server/logos.js` finds the logo by itself, saves it once per company in the database and looks again every hour when none was found. It needs proof: the official website in `server/sites.js` or in the job's own link, or the company's hiring page. A name alone is never enough; initials are shown instead. Raise `RULES` there when the rules change, and every saved logo is proved again.

## The phone app

Android paints its bottom button bar with `theme_color` from `public/manifest.webmanifest`. An installed app picks up a new manifest only when Chrome updates it, or when it is installed again.
