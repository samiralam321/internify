# Internify°

Live internships, fresher jobs and challenges for your graduation batch, plus an easy way to ask someone in the team for a referral.

## What it does

- **Live roles.** Reads public job posts, turns each post into a structured role, follows short links to show where Apply really goes, merges reposts and drops anything expired or older than 45 days. Open pages check again every 45 seconds.
- **Real logos.** Each company's own logo, or its initials when we cannot be sure which company it is. See below.
- **An app.** Installs from the browser on Android, iPhone, Windows and Mac, opens without a network, and can send an alert when a role for your batch appears.
- **Straight from employers.** Reads the public job lists of about 100 companies and keeps the internships and fresher roles in India.
- **Closed jobs leave by themselves.** See below.
- **Your batch.** Pick a graduation year and only roles that year can apply to are listed.
- **Referrals in three steps.** See below.
- **Tracker.** Saved, applied, interview, offer. A phone shows one stage at a time, a wide screen shows four lanes you can drag between. Each role offers its next step, and moving or removing one can be undone. Kept in the visitor's browser, with an optional backup. See below.
- **"Am I a good fit?"** Compares a resume with a role on the student's own device, with an optional deeper check by a free AI model. See below.
- **Yearly programs.** 47 curated programs with official links.

## How asking for a referral works

One page, `src/pages/Referrals.tsx`, no account needed:

1. Pick a role from the list, or add any opening.
2. Find someone in that team. The page opens LinkedIn's own search for recent referral posts, people in the team, or seniors from the same college. We do not collect or store employees' details.
3. Send the note. `src/lib/message.ts` writes it, and it goes from the student's own mail or LinkedIn.

The page then keeps track of who was asked and says when a week has passed. Details and asks stay on the device (`src/lib/asks.ts`).

Employees can also list themselves at `/refer`. When one works at the chosen company, they appear first in step 2 and the note goes to them through the site, under the rules below.

## How a listed employee is verified

1. They open a 6-digit code sent to their company mailbox. Personal and college addresses are refused.
2. The email domain decides the company, from the list in `server/companies.js`. They cannot type a different one.
3. A domain that is not in the list stays hidden until an admin approves it at `/review`.
4. The check lapses after 90 days unless they confirm the mailbox again.
5. Three reports from students take them off the list until an admin has looked.

Blocks and report pauses survive deleting the account. While someone is not approved, they cannot see or answer student requests.

Students can have 3 unanswered requests at a time. Requests close after 7 days. Students can send 8 requests a day and ask one person twice a week. A student's email is shown only after the referrer accepts, their resume is hidden again after a decline, and a referrer's email is never shown.

## Logos

- `public/logos/c/` holds logos checked by eye, listed in `server/tiles.js`. To add one, put a square svg or webp there and add its name to the list.
- For any other company, `server/logos.js` looks for the icon of its official site and saves it in the database. It shows nothing when the name is doubtful, because a wrong logo is worse than initials.

## Where jobs come from, and when they leave

- `server/feed.js` reads public channel posts. An edited post changes the role, a post marked "Closed" removes it.
- `server/boards.js` reads employers' own lists through the public APIs of Greenhouse, Lever, Ashby and SmartRecruiters, each about every 15 minutes. To add a company, add a line there. A role the company removes leaves the site at the next read.
- `server/openings.js` opens each job's own page about every 3 hours. Two "gone" answers in a row hide the role. A site that refuses to answer changes nothing, and some sites show closed jobs as open, so a few can stay until they are 45 days old.
- LinkedIn is linked, not copied. Its rules forbid automated reading (see its `robots.txt`), so `LinkedInRow.tsx` opens its own Easy Apply search.

## The phone app

- Android paints its bottom button bar with `theme_color` from `public/manifest.webmanifest`. It is one fixed colour, so it matches the white tab bar. The top bar follows the batch through the `theme-color` tag. An installed app picks up a new manifest only when Chrome updates it, or when it is installed again.
- `src/lib/motion.ts` has the page fade and the touch ripple (which shows only on a real press, never on the bottom tabs), `openTab` in `src/lib/router.tsx` makes each tab remember its place, and `PullToRefresh.tsx` and `Snackbar.tsx` do what their names say.

## The tracker's backup and reminders

- The backup is off until someone turns it on. `server/merge.js` joins two copies and is used by the page and the server: the newest change to each role wins, and removed roles are remembered for 180 days so an old copy cannot bring them back. `server/tracker.js` rebuilds every item field by field before storing it.
- "Not selected" is the field `ended`, not a fifth stage, so an older open page can still read the list.
- Reminders need alerts, not an account. `src/lib/reminders.ts` works out the times on the device, `remind` in `server/push.js` writes the words and sends them.

## The fit check

- `shared/fit.js` holds the rules: a list of skills, what a job page requires or only prefers, "any one of" lists, and its batch, CGPA and experience rules. This part needs no AI service, key or limit.
- The server (`GET /api/fit?id=`) turns the job page into short facts and lets every visitor share that answer. `server/jobtext.js` finds the page from the role's id: the employer's hiring system first, then the job's own page. When a site does not allow it, the student pastes the text, which stays on the device too.
- Some job sites that publish every opening in full are read too (`OPEN_SITES`). LinkedIn forbids automated reading, so `server/jobtext.js` never opens it: it looks for the same role in the employer's own list, and otherwise the student copies the description and taps Paste and compare.
- The comparison runs in the browser (`src/components/FitCheck.tsx`). The resume is not sent for it.
- `server/ai.js` is the deeper check. It is off, and its button hidden, until `GROQ_API_KEY` is set. It asks GPT-OSS 120B on Groq, then Qwen 3.8 27B and GPT-OSS 20B when one is busy or used up. The free plan has no card, so it stops at its limits instead of billing.
- It sends the resume only when a signed-in student asks, without emails, phone numbers and links, and neither stores nor logs it. A quote that is not in the resume is dropped, and the fixed rules decide batch, CGPA and degree.
- Limits: `AI_PER_STUDENT` (10 a day) and `AI_PER_DAY` (150 a day for everyone). Groq's own free allowance is 200,000 tokens a day for each model, about 35 to 50 checks. Set either to 0 to turn it off.
- To teach it a new skill, add one row to the list in `shared/fit.js` and a line in `tests/fit.test.js`.

## Updates and alerts

- A daily Vercel cron (10:00 in India) opens the feed too, so morning reminders go out even when GitHub is late.

- Something must open `/api/jobs?check=1` every few minutes, so new roles are found and alerts go out when nobody is on the site. GitHub's own schedule (`.github/workflows/check-roles.yml`) often runs hours late and stops after 60 days without a commit, so it is only the spare. Use a free timer such as cron-job.org, every 5 minutes. The address needs no key.
- `server/push.js` sends alerts: one message per device at most every 10 minutes, none from 22:00 to 08:00 India time. A message the push service could not take is sent again next time. The app page has a test button, and lets a student pick several batches and software roles only. `server/software.js` sorts titles; an unclear title or an unstated batch is always sent. Only the live site sends alerts, never a preview.
- The alert key is made from `AUTH_SECRET`. Changing that secret ends every alert until people open the app again.

## Run it

```bash
npm install
npm run dev
```

No keys are needed locally: `npm run dev` uses an in-process Postgres (emptied on restart) and a pretend mailbox at `/__mail`.

- `npm test`: feed parser, sign-in, referral rules, and `security.test.js`, where each test plays an attacker
- `npm run preview`: the built site with the API, to try the app and offline mode
- `npm run build`: type-check and production build
- `npm run lint`

## Security rules to keep

- Never list a referrer or show a student's details without the `LISTED` check in `server/referrals.js`.
- Quote people's words in emails only through `quoted()`, which removes links.
- Raise `SCHEMA_VERSION` in `server/db.js` when tables change, and keep changes compatible with the live version.
- The Content-Security-Policy in `vercel.json` refuses inline scripts and other sites. Add a source there only when a feature needs it.

## Deploy on Vercel

The live feed works with no setup. Referrals say "open soon" until these are set (see `.env.example`):

| Variable | What it is |
|---|---|
| `DATABASE_URL` | Postgres. Tables are created on first use. |
| `AUTH_SECRET` | 24 or more random characters |
| `SMTP_USER`, `SMTP_PASS` | Mailbox that sends the codes |
| `ADMIN_EMAILS` | Who can open `/review` |
| `SITE_URL` | Address used in emails |

## Where things are

- `server/posts.js` parses posts, `server/feed.js` builds the feed. Add a channel in `feed.js` or with `FEED_SOURCES`.
- `server/referrals.js` holds every referral rule.
- `api/` holds the four Vercel functions. The server is plain JavaScript with JSDoc types, checked by `tsc`.
- `dev/sw.js` is the offline and alert code. The build turns it into `/sw.js`.
- `src/pages/` and `src/index.css` are the interface.
