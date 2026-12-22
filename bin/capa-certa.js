#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { layout, templateSVG, templatePDF, readInfo, check, SpecError } from '../src/core.js';
import { MESSAGES, say } from '../src/messages.js';

const HELP = `capa-certa template --profile uiclap --width 160 --height 230 --spine 6 --out template.pdf
capa-certa check cover.pdf --profile uiclap --width 160 --height 230 --spine 6

  --profile  uiclap | kdp | custom        --lang   pt | es | en (pt)
  --width, --height, --spine   mm         --bleed, --safe   mm (override the profile)
  --pages    page count (with --paper on kdp, or with --mm-per-page)
  --paper    white | cream | standard-color | premium-color (kdp)
  --out      .pdf or .svg (template)      --no-barcode   without the ISBN area

Exit code: 0 no errors, 1 cover has errors, 2 invalid use.`;

const str = { type: 'string' };
let lang = 'pt';
try {
  const { values: v, positionals: [cmd, file, ...extra] } = parseArgs({
    allowPositionals: true,
    options: {
      profile: str, width: str, height: str, spine: str, bleed: str, safe: str, pages: str, paper: str,
      'mm-per-page': str, out: str, lang: str, 'no-barcode': { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    },
  });
  if (v.lang && !MESSAGES[v.lang]) throw new Error(`--lang: ${v.lang}`);
  lang = v.lang ?? lang;
  if (v.help || !cmd) console.log(HELP);
  else {
    const num = (k) => (v[k] === undefined ? undefined : Number(v[k].replace(',', '.')));
    const L = layout({
      profile: v.profile, width: num('width'), height: num('height'), spine: num('spine'), bleed: num('bleed'),
      safe: num('safe'), pages: num('pages'), paper: v.paper, mmPerPage: num('mm-per-page'),
      ...(v['no-barcode'] && { barcode: false }),
    });
    if (cmd === 'template' && !file) {
      const out = v.out ?? 'template.pdf';
      if (!/\.(pdf|svg)$/i.test(out)) throw new Error('--out: .pdf | .svg');
      await writeFile(out, /\.svg$/i.test(out) ? templateSVG(L, { lang }) : templatePDF(L, { lang }));
      const px = L.pixels(L.minDpi);
      console.log(`${out}: ${L.total.w.toFixed(2)} x ${L.total.h.toFixed(2)} mm (${px.w} x ${px.h} px, ${L.minDpi} dpi)`);
    } else if (cmd === 'check' && file && !extra.length) {
      const r = check(L, await readInfo(await readFile(file)));
      const mark = { ok: '[ok]', warn: '[!]', error: '[x]' };
      for (const i of r.issues) console.log(`${mark[i.level]} ${say(lang, i.code, i.params)}`);
      console.log(say(lang, r.ok ? 'passed' : 'failed'));
      process.exitCode = r.ok ? 0 : 1;
    } else throw new Error(HELP);
  }
} catch (e) {
  console.error(e instanceof SpecError ? say(lang, e.code, e.params) : e.message);
  process.exitCode = 2;
}
