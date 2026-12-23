import { useState } from 'react';
import { act, useAction, useReferrals } from '../lib/api';

export default function Privacy() {
  const { me, reload } = useReferrals();
  const { busy, error, run } = useAction();
  const [sure, setSure] = useState(false);
  const [gone, setGone] = useState(false);
  return (
    <>
      <section className="band"><div className="wrap pagehead"><h1>Privacy and your data</h1></div></section>
      <div className="wrap page stack prose" style={{ marginInline: 'auto' }}>
        <h2>If you only browse</h2>
        <p>Your batch, filters and tracker stay on your device. We count page visits with Vercel Web Analytics, which uses no cookies and never sees what you search for.</p>
        <h2>If you turn on alerts</h2>
        <p>Your browser gives us an address for sending alerts to that one device. We store it with the batch you picked, and nothing about who you are. Turning alerts off deletes it, and so does not opening the app for four months.</p>
        <h2>If you ask for a referral</h2>
        <p>We store your email, name, college, graduation year, resume link and requests. The person you ask sees everything except your email. They see your email only after they agree to refer you. If they decline or do not answer, your resume, links and note are hidden from them again.</p>
        <h2>If you refer</h2>
        <p>We store your work email and badge. Students see your name, title, company and email domain, never the address itself. If we block someone, we keep a scrambled mark of their address after they delete their account, so they cannot simply start again.</p>
        <h2>Email and cookies</h2>
        <p>We email sign-in codes and news about your own requests, nothing else. One cookie keeps you signed in for 30 days.</p>
        <h2>How long we keep it</h2>
        <p>Finished requests are deleted after 180 days. A completed referral stays only as a number, without your details.</p>
        {me && <><h2>Signed in somewhere else?</h2><p>This signs you out on every phone and computer, including this one.</p><div><button type="button" className="btn" disabled={busy} onClick={() => void run(async () => { await act('logout.all'); await reload(); })}>Sign out everywhere</button></div></>}
        {error && <p className="note bad" role="alert">{error}</p>}
        <h2>Delete everything</h2>
        {gone ? <p className="note good" role="status">Your account, profile and requests are deleted.</p> : me ? (
          <div className="stack">
            <p>This removes {me.email}, your profile and every request you sent or received. It cannot be undone.</p>
            {sure
              ? <div className="actions"><button type="button" className="btn danger" disabled={busy} onClick={() => void run(async () => { await act('account.delete'); setGone(true); await reload(); })}>Yes, delete my data</button><button type="button" className="btn" onClick={() => setSure(false)}>Keep it</button></div>
              : <div><button type="button" className="btn danger" onClick={() => setSure(true)}>Delete my data</button></div>}
          </div>
        ) : <p>Sign in on the Referrals page first, then come back here to delete your account.</p>}
      </div>
    </>
  );
}
