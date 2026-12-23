# Internify°

Live internships, fresher jobs and challenges for your graduation batch, plus free referrals from employees who proved where they work.

## What it does

- **Live roles.** Reads public job posts, turns each post into a structured role, follows short links to show where Apply really goes, merges reposts and drops anything expired or older than 45 days. Open pages check again every 2 minutes.
- **Your batch.** Pick a graduation year and only roles that year can apply to are listed.
- **Verified referrals.** See the rules below.
- **Tracker.** Saved, applied, interview, offer. Kept in the visitor's browser.
- **Yearly programs.** 47 curated programs with official links.

## How a referrer is verified

1. They open a 6-digit code sent to their company mailbox. Personal and college addresses are refused.
2. The email domain decides the company, from the list in `server/companies.js`. They cannot type a different one.
3. A domain that is not in the list stays hidden until an admin approves it at `/review`.
4. The check lapses after 90 days unless they confirm the mailbox again.
5. Three reports from students take them off the list until an admin has looked.

Blocks and report pauses survive deleting the account. While someone is not approved, they cannot see or answer student requests.

Students can have 3 unanswered requests at a time. Requests close after 7 days. Students can send 8 requests a day and ask one person twice a week. A student's email is shown only after the referrer accepts, their resume is hidden again after a decline, and a referrer's email is never shown.

## Run it

```bash
npm install
npm run dev
```

No keys are needed locally: `npm run dev` uses an in-process Postgres (emptied on restart) and a pretend mailbox at `/__mail`.

- `npm test`: feed parser, sign-in, referral rules, and `security.test.js`, where each test plays an attacker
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
- `api/` holds the two Vercel functions. The server is plain JavaScript with JSDoc types, checked by `tsc`.
- `src/pages/` and `src/index.css` are the interface.
