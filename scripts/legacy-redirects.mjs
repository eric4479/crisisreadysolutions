// Static hosts that do not honour _redirects (plain static servers, GitHub Pages)
// still need the legacy .html URLs to resolve. Emit tiny canonical + refresh stubs.
import { writeFileSync, existsSync } from 'node:fs';
const map = {
  'terms.html': '/terms/', 'privacy.html': '/privacy/', 'contact.html': '/contact/',
  'about.html': '/about/', 'services.html': '/services/', 'why-aha.html': '/why-aha/',
  'glossary.html': '/glossary/', 'index.html': '/',
};
let made = 0;
for (const [file, target] of Object.entries(map)) {
  const out = `dist/${file}`;
  if (existsSync(out)) continue;
  writeFileSync(out, `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>Moved · Crisis Ready Solutions</title><meta name="robots" content="noindex">
<link rel="canonical" href="${target}"><meta http-equiv="refresh" content="0; url=${target}">
</head><body><p>This page has moved to <a href="${target}">${target}</a>.</p></body></html>\n`);
  made++;
}
console.log(`legacy redirect stubs: ${made}`);
