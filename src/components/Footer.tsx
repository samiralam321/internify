import { useFeed } from '../lib/api';
import { Link } from '../lib/router';

export function Footer() {
  const { feed } = useFeed();
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="stack">
          <p className="prose">
            Live roles come from public Source channels
            {feed?.sources.map((s, i) => (
              <span key={s.channel}>{i === 0 ? ' ' : i === feed.sources.length - 1 ? ' and ' : ', '}<a className="textlink" href={`https://posts.example/${s.channel}`} target="_blank" rel="noopener noreferrer">{s.channel}</a></span>
            ))}. We do not post them ourselves, so read the company’s page before you apply. No real employer or referrer asks you to pay.
          </p>
          <p>Made by <a className="textlink" href="https://samirintech.vercel.app/" target="_blank" rel="noopener noreferrer">Sam</a></p>
        </div>
        <ul>
          <li><Link className="textlink" to="/refer">Refer students from your company</Link></li>
          <li><Link className="textlink" to="/programs#portals">Official career portals</Link></li>
          <li><Link className="textlink" to="/privacy">Privacy and your data</Link></li>
        </ul>
      </div>
    </footer>
  );
}
