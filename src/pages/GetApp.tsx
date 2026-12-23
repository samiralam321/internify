import { Download } from 'lucide-react';
import { AlertButton } from '../components/AlertButton';
import { useAlerts } from '../lib/alerts';
import { isApple, isInstalled, useInstall } from '../lib/device';

export default function GetApp() {
  const install = useInstall();
  const alerts = useAlerts();
  const here = isInstalled();
  return (
    <>
      <section className="band"><div className="wrap pagehead">
        <h1>{here ? 'You have the app' : 'Put Internify on your phone or computer'}</h1>
        <p>{here ? 'It updates itself. There is nothing to download again.' : 'It opens from its own icon, works without a network, and can tell you when a role for your batch appears. It takes almost no space.'}</p>
        {install && <div className="actions" style={{ marginTop: '1.5rem' }}><button type="button" className="onband" onClick={() => void install()}><Download size={18} aria-hidden="true" />Install Internify</button></div>}
      </div></section>
      <div className="wrap page stack wide">
        {!here && (
          <section className="stack prose" aria-label="How to install">
            {!install && !isApple && <p className="note">Your browser has not offered to install it here. These steps do the same thing.</p>}
            <div><h2>Android</h2><p>Open this page in Chrome. Tap the three dots at the top right, then <b>Add to Home screen</b>, then <b>Install</b>.</p></div>
            <div><h2>iPhone and iPad</h2><p>Open this page in Safari. Tap the Share button, then <b>Add to Home Screen</b>.</p></div>
            <div><h2>Windows, Mac and Chromebook</h2><p>Open this page in Chrome or Edge. Click the install icon at the right end of the address bar.</p></div>
          </section>
        )}
        <section className="stack prose">
          <h2>Alerts for your batch</h2>
          <p>We look for new roles every few minutes and send one alert for all of them, at most every half hour and never between 10 at night and 8 in the morning. If you track roles, you are also reminded before one closes and before an interview.</p>
          {alerts === 'none' && <p className="note">This browser cannot show alerts.</p>}
          {alerts === 'install' && <p className="note">On an iPhone, alerts work after you add Internify to your home screen and open it from there.</p>}
          {alerts === 'blocked' && <p className="note bad">Notifications are blocked for this site. Allow them in your browser’s site settings, then come back here.</p>}
          {(alerts === 'on' || alerts === 'off') && <div className="actions"><AlertButton className="btn" /></div>}
        </section>
      </div>
    </>
  );
}
