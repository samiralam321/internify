// Writes /sw.js at build time, with the list of files the app needs offline.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const FIXED = ['/', '/boot.js', '/favicon.svg', '/manifest.webmanifest', '/icons/icon-192.png'];

/** @returns {import('vite').Plugin} */
export function offline() {
  return {
    name: 'internify-offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const built = Object.keys(bundle)
        // Other alphabets' fonts are fetched only if a name needs them.
        // The PDF reader is large and only needed to add a resume.
        .filter((f) => (/\.(js|css)$/.test(f) && !/\/pdf/.test(f)) || /-latin-(standard|wght)-normal-.*\.woff2$/.test(f)).sort().map((f) => `/${f}`);
      const source = readFileSync('dev/sw.js', 'utf8');
      // The saved page also keeps its security headers, so a change to those makes a new version too.
      const others = ['index.html', 'vercel.json', ...FIXED.slice(1).map((f) => `public${f}`)];
      const version = createHash('sha256').update(source + built.join() + others.map((f) => readFileSync(f, 'latin1')).join()).digest('hex').slice(0, 10);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: source.replace("'__VERSION__'", JSON.stringify(version)).replace("['__FILES__']", JSON.stringify([...FIXED, ...built])) });
    },
  };
}
