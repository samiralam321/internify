// Runs the files in /api inside `npm run dev`, with an in-process Postgres and
// a pretend mailbox, so the whole site works locally with no accounts or keys.
import { randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const load = (/** @type {string} */ file) => import(pathToFileURL(path.resolve(file)).href);

/** @returns {import('vite').Plugin} */
export function localApi() {
  /** @type {{to: string, subject: string, text: string}[]} */
  const outbox = [];
  /** @type {Promise<void> | null} */
  let ready = null;

  const prepare = async () => {
    try { process.loadEnvFile('.env.local'); } catch { /* the site works without one */ }
    const [db, mail] = await Promise.all([load('server/db.js'), load('server/mail.js')]);
    process.env.AUTH_SECRET ||= randomBytes(32).toString('hex');
    if (!db.hasDatabase()) {
      const { PGlite } = await import('@electric-sql/pglite');
      db.setDatabase(new PGlite());
    }
    if (!mail.hasMailer()) {
      mail.setMailer(async (/** @type {typeof outbox[number]} */ m) => {
        outbox.unshift(m);
        console.log(`\n[local mail] to ${m.to}\n  ${m.subject}`);
      });
    }
  };

  /** @param {{middlewares: import('vite').Connect.Server}} server */
  const serve = (server) => {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
        // The same short links as in vercel.json.
        const short = url.pathname.match(/^\/([rb])\/([\w-]+)$/);
        if (short) { url.pathname = '/api/role'; url.search = `?${short[1] === 'r' ? 'share' : 'batch'}=${short[2]}`; }
        if (url.pathname === '/__mail') {
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify(outbox));
          return;
        }
        const name = url.pathname.match(/^\/api\/([a-z]+)$/)?.[1];
        if (!name) return next();
        try {
          ready ??= prepare();
          await ready;
          const mod = await load(`api/${name}.js`);
          const handler = mod[req.method ?? 'GET'];
          if (!handler) { res.statusCode = 405; res.end(); return; }
          const chunks = [];
          for await (const c of req) chunks.push(c);
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
          const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks);
          const out = await handler(new Request(url, { method: req.method, headers, body }));
          res.statusCode = out.status;
          out.headers.forEach((/** @type {string} */ v, /** @type {string} */ k) => { if (k !== 'set-cookie') res.setHeader(k, v); });
          if (out.headers.getSetCookie().length) res.setHeader('set-cookie', out.headers.getSetCookie());
          res.end(Buffer.from(await out.arrayBuffer()));
        } catch (err) {
          console.error(err);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Local API failed. See the terminal.' }));
        }
      });
  };
  return {
    name: 'internify-local-api',
    apply: (_config, { command, isPreview }) => command === 'serve' || Boolean(isPreview),
    configureServer: serve,
    configurePreviewServer: serve,
  };
}
