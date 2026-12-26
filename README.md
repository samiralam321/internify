<div align="center">

# Internify°

**Live internships and fresher jobs for your graduation batch, in one fast app.**

[**Open the app**](https://internify-campus.vercel.app) · [Get it on your phone](https://internify-campus.vercel.app/app) · [Privacy](https://internify-campus.vercel.app/privacy)

![React 19](https://img.shields.io/badge/React_19-12131a?logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-12131a?logo=typescript&logoColor=3178c6)
![Vite](https://img.shields.io/badge/Vite-12131a?logo=vite&logoColor=ffc629)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-12131a?logo=postgresql&logoColor=66bdff)
![Vercel](https://img.shields.io/badge/Vercel-12131a?logo=vercel&logoColor=white)

<img src="docs/desktop.webp" alt="The list of live roles for the batch of 2027, with one role open beside it" width="920">

</div>

## Why

Students miss good openings because they are scattered, already closed, or meant for another batch. Internify shows only what **your** batch can apply to today, helps you ask someone in the team for a referral, and keeps track of what you sent.

## What you can do

| | |
|---|---|
| **See what is open for your batch** | Pick your graduation year. New roles appear on their own, and closed ones leave. |
| **Hear about new roles first** | Alerts on your phone for the batches you choose, and for software roles only if you like. |
| **Best roles first** | Add your resume once, and the roles that fit you best come first, in the list and in alerts. It is worked out on your own device. |
| **Check your fit** | See which skills match a role, what is missing and what to do about it. |
| **Know it is real** | See when a job was last checked open, whether Apply leads to the company itself, and warnings about fees or reports from other students. |
| **Get ready** | Save a role to get what to revise, questions to practise, and the lines of your resume to use. |
| **Ask for a referral** | Three steps: pick a role, find the right person, send a note that is already written for you. |
| **Track every application** | Saved, applied, interview, offer, with last dates, reminders and an optional backup. |
| **See who replies** | Students say what they heard back. Totals are shown without names, once enough have answered. |
| **Share it** | A ready picture for any role, or one link to everything open for your batch. |
| **Plan ahead** | 47 yearly programs, hackathons and fellowships with their official links. |

<div align="center">
<img src="docs/phone.webp" alt="Four phone screens: live roles, one role, asking for a referral, and the tracker" width="920">
</div>

## Works like a real app

- Installs from the browser on Android, iPhone, Windows and Mac.
- Opens at once from a copy on the device, and works without a network.
- Updates itself in the background, and offers a Refresh button when you are in the middle of something.
- Tabs keep their place, sheets follow your finger, and Back does what you expect.
- Dark mode, keyboard shortcuts, screen reader labels and reduced motion are supported.

## Private and safe by design

- No account is needed to browse, check your fit, ask for a referral or use the tracker.
- Reports and answers carry no name, email or account.
- Your resume stays on your device. The optional deeper AI check asks first, and removes emails, phone numbers and links before sending.
- Employees who offer referrals are verified through their company mailbox, and checked again every 90 days.
- Sign-in uses one-time codes. There are no passwords to leak.
- A strict Content Security Policy: no inline scripts and no code from other sites.
- `tests/security.test.js` plays an attacker against sign-in, referrals and personal data.

## Built with

| Part | Tools |
|---|---|
| App | React 19, TypeScript, Vite, hand-written CSS |
| Server | Vercel Functions in plain JavaScript with checked types |
| Data | PostgreSQL |
| Offline and alerts | Service worker, Web Push |
| Tests | Node's own test runner, with an in-process Postgres |

## Run it on your computer

You need Node.js 22 or newer.

```bash
git clone https://github.com/samiralam321/internify.git
cd internify
npm install
npm run dev
```

No keys are needed. A temporary database and a pretend mailbox (`/__mail`) start with it.

| Command | What it does |
|---|---|
| `npm run dev` | The app and its API, with live reload |
| `npm test` | Every test |
| `npm run build` | Type check and production build |
| `npm run preview` | The built app, to try it offline |
| `npm run lint` | Code checks |

## Where things are

```text
src/      the app: pages, components, styles
api/      the addresses the app talks to
server/   the rules: roles, referrals, sign-in, alerts, fit check
shared/   fit rules used by both the app and the server
dev/      local tools and the service worker
tests/    tests for every rule
docs/     notes for running and changing the project
```

Putting your own copy online, and the rules to keep when changing the code, are in [docs/maintaining.md](docs/maintaining.md).

---

<div align="center">

Designed and built by [**Samir Alam**](https://github.com/samiralam321)

</div>
