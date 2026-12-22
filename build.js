// Junta web/page.html + src/*.js em capa-certa.html, que abre com dois cliques e funciona sem internet.
import { readFileSync, writeFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const js = ['src/core.js', 'src/messages.js', 'web/app.js'].map(read).join('\n')
  .replace(/^import .*$/gm, '').replace(/^export /gm, '');
const html = read('web/page.html').replace('/*APP*/', () => js);
if (process.argv.includes('--check')) {
  if (read('capa-certa.html') !== html) { console.error('capa-certa.html desatualizado: rode "npm run build"'); process.exit(1); }
} else writeFileSync(new URL('capa-certa.html', import.meta.url), html);
