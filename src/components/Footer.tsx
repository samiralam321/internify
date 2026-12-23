import { Link } from '../lib/router';

export function Footer() {
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="stack">
          <p className="prose">
            Live roles are collected automatically from public job posts. We do not post them ourselves, so read the company’s page before you apply. No real employer or referrer asks you to pay.
          </p>
          <p>Made by <a className="textlink" href="https://samirintech.vercel.app/" target="_blank" rel="noopener noreferrer">Sam</a></p>
        </div>
        <ul>
          <li><Link className="textlink" to="/refer">Refer students from your company</Link></li>
          <li><Link className="textlink" to="/programs#portals">Official career portals</Link></li>
          <li><Link className="textlink" to="/app">Get the app and alerts</Link></li>
          <li><Link className="textlink" to="/privacy">Privacy and your data</Link></li>
        </ul>
      </div>
    </footer>
  );
}
