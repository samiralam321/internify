# Internify°

Live internships, fresher jobs and challenges for your graduation batch, plus free referrals from employees who proved where they work.

## What it does

- **Live roles.** Reads public Source channels ([source_one](https://posts.example/source_one), [source_two](https://posts.example/source_two)), turns each post into a structured role, follows short links to show where Apply really goes, merges reposts and drops anything expired or older than 45 days. Open pages check again every 2 minutes.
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

Students can have 3 unanswered requests at a time. Requests close after 7 days. A student's email is shown only after the referrer accepts, and a referrer's email is never shown.

## Run it

```bash
npm install
npm run dev
```

No keys are needed locally: `npm run dev` uses an in-process Postgres (emptied on restart) and a pretend mailbox at `/__mail`.

- `npm test`: feed parser, sign-in and referral rules
- `npm run build`: type-check and production build
- `npm run lint`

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
