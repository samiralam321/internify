import { useState } from 'react';
import { SignIn } from '../components/SignIn';
import { act, useAction, useReferrals } from '../lib/api';
import { forgetMe, useAsks, useDetails } from '../lib/asks';
import { forgetBackup, signOut } from '../lib/backup';
import { forgetResume, useResume } from '../lib/resume';

export default function Privacy() {
  const { me, ai, reload } = useReferrals();
  const resumeKept = useResume() !== null;
  const { busy, error, run } = useAction();
  const [sure, setSure] = useState(false);
  const [gone, setGone] = useState(false);
  const [signing, setSigning] = useState(false);
  const asks = useAsks();
  const { name, college, resume, proof } = useDetails();
  const kept = asks.length > 0 || Boolean(name || college || resume || proof);
  return (
    <>
      <section className="band"><div className="wrap pagehead"><h1>Privacy and your data</h1></div></section>
      <div className="wrap page stack prose" style={{ marginInline: 'auto' }}>
        <h2>If you only browse</h2>
        <p>Your batch, filters and tracker stay on your device, unless you back the tracker up. We count page visits with Vercel Web Analytics, which uses no cookies and never sees what you search for.</p>
        <h2>If you turn on alerts</h2>
        <p>Your browser gives us an address for sending alerts to that one device. We store it with the batches and kind of role you picked, and nothing about who you are. If you track roles, we also store the title, company and date of each coming reminder until that date has passed. Turning alerts off deletes all of it, and so does not opening the app for four months.</p>
        <h2>If you back up your tracker</h2>
        <p>We store your email and the roles in your tracker: title, company, link, stage and dates. Nobody else can see them. You can delete the copy on the Tracker page at any time. Signing out also clears the tracker from that device, and it returns when you sign in.</p>
        <h2>If you check your fit for a role</h2>
        <p>Your resume stays on this device. The PDF is read here, and the comparison with every role runs here too, also the one in an alert. It stays until you remove it or sign out.</p>
        {ai && <p>If you press “Get a deeper check with AI”, your resume text and the job go through our server to Groq, a free AI service in the United States. Emails, phone numbers and links are taken out first, but your name is not, if it is in the text. We do not store the text or the answer, only how many checks you made that day. Groq does not train on it and does not keep it by default. It may log it for up to 30 days to fix errors or stop misuse.</p>}
        {resumeKept && <div><button type="button" className="btn" onClick={forgetResume}>Remove my resume from this device</button></div>}
        <h2>If you report a job or say you heard back</h2>
        <p>You need no account for this. We store the job, your answer and a scrambled mark made from a random number on this device, so one device counts once. We do not store your name, email or resume with it. What students heard back is shown only as totals for a company, once 5 or more have answered. Reports are deleted after 90 days and answers after 400.</p>
        <h2>If you share a picture</h2>
        <p>It is drawn on your device. It shows the job, and nothing about you.</p>
        <h2>If you ask for a referral</h2>
        <p>Your name, college, resume link, notes and the people you asked stay on this device. When you send a note from your own email or LinkedIn, we never see it. If you use a shared computer, clear them when you are done.</p>
        {kept && <div><button type="button" className="btn" onClick={forgetMe}>Clear my referral details from this device</button></div>}
        <p>Some employees are listed on Internify itself. Only if you ask one of them, we store your email, name, college, graduation year, resume link and that request. The person you ask sees everything except your email. They see your email only after they agree to refer you. If they decline or do not answer, your resume, links and note are hidden from them again.</p>
        <h2>If you refer</h2>
        <p>We store your work email and badge. Students see your name, title, company and email domain, never the address itself. If we block someone, we keep a scrambled mark of their address after they delete their account, so they cannot simply start again.</p>
        <h2>Email and cookies</h2>
        <p>We email sign-in codes and news about your own requests, nothing else. One cookie keeps you signed in for 30 days.</p>
        <h2>How long we keep it</h2>
        <p>Finished requests are deleted after 180 days. A completed referral stays only as a number, without your details.</p>
        {me && <><h2>Signed in somewhere else?</h2><p>This signs you out on every phone and computer, including this one.</p><div><button type="button" className="btn" disabled={busy} onClick={() => void run(async () => { await signOut(true); await reload(); })}>Sign out everywhere</button></div></>}
        {error && <p className="note bad" role="alert">{error}</p>}
        <h2>Delete everything</h2>
        {gone ? <p className="note good" role="status">Your account, profile, requests and tracker backup are deleted.</p> : me ? (
          <div className="stack">
            <p>This removes {me.email}, your profile, your tracker backup and every request you sent or received. It cannot be undone.</p>
            {sure
              ? <div className="actions"><button type="button" className="btn danger" disabled={busy} onClick={() => void run(async () => { await act('account.delete'); forgetBackup(); forgetResume(); setGone(true); await reload(); })}>Yes, delete my data</button><button type="button" className="btn" onClick={() => setSure(false)}>Keep it</button></div>
              : <div><button type="button" className="btn danger" onClick={() => setSure(true)}>Delete my data</button></div>}
          </div>
        ) : signing ? <div className="panel"><SignIn /></div> : (
          <div className="stack"><p>Only people who backed up a tracker, sent a request to a listed employee, or are listed, have an account. Sign in to delete yours.</p><div><button type="button" className="btn" onClick={() => setSigning(true)}>Sign in</button></div></div>
        )}
      </div>
    </>
  );
}
