import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { layout, templatePDF, templateSVG, readInfo, check, spineFromPages, blankEdges, PROFILES } from '../src/core.js';
import { MESSAGES, say } from '../src/messages.js';

const book = { profile: 'uiclap', width: 160, height: 230, spine: 6 };
const L = layout(book);
const codes = (r) => r.issues.map((i) => i.code);
const png = (w, h) => { const b = Buffer.alloc(33); b.writeUInt32BE(0x89504e47, 0); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b; };
const enc = (s) => new Uint8Array(Buffer.from(s, 'latin1'));

test('UICLAP: medidas de um gabarito real (16x23, lombada 6 mm)', () => {
  assert.deepEqual(L.total, { w: 336, h: 240 });
  assert.deepEqual(L.pixels(600), { w: 7937, h: 5669 });
  assert.deepEqual(L.barcode, { x: 95, y: 185, w: 60, h: 40 });
});

test('KDP: 6x9 pol., 200 páginas, papel creme', () => {
  const k = layout({ profile: 'kdp', width: 152.4, height: 228.6, pages: 200, paper: 'cream' });
  assert.ok(Math.abs(k.spine / 25.4 - 0.5) < 1e-9);
  assert.ok(Math.abs(k.total.w / 25.4 - 12.75) < 1e-9);
  assert.ok(Math.abs(k.total.h / 25.4 - 9.25) < 1e-9);
});

test('KDP: poucas páginas', () => {
  const s = { profile: 'kdp', width: 152.4, height: 228.6, paper: 'white' };
  assert.throws(() => layout({ ...s, pages: 23 }), { code: 'tooFewPages' });
  assert.ok(codes(check(layout({ ...s, pages: 60 }), { type: 'unknown' })).includes('noSpineText'));
});

test('dados inválidos são recusados', () => {
  assert.throws(() => layout({ ...book, spine: undefined }), { code: 'missingSpine' });
  assert.throws(() => layout({ ...book, spine: NaN }), { code: 'invalidSpine' });
  assert.throws(() => layout({ ...book, width: NaN }), { code: 'invalidSize' });
  assert.throws(() => layout({ ...book, bleed: NaN }), { code: 'invalidMargins' });
  assert.throws(() => layout({ ...book, profile: 'x' }), { code: 'invalidProfile' });
  assert.throws(() => layout({ profile: 'kdp', width: 150, height: 200, pages: 100, paper: 'x' }), { code: 'invalidPaper' });
  assert.throws(() => spineFromPages(10.5, 0.1), { code: 'invalidPages' });
});

test('o gabarito em PDF passa na própria conferência', async () => {
  for (const lang of ['pt', 'es', 'en']) {
    const info = await readInfo(templatePDF(L, { lang }));
    assert.equal(info.pages, 1);
    assert.ok(check(L, info).ok);
  }
});

test('PDF: posições do xref apontam para os objetos', () => {
  const s = Buffer.from(templatePDF(L)).toString('latin1');
  const x = +s.match(/startxref\n(\d+)/)[1];
  assert.ok(s.startsWith('xref', x));
  [...s.slice(x).matchAll(/(\d{10}) 00000 n/g)].forEach((m, i) => assert.ok(s.startsWith(`${i + 1} 0 obj`, +m[1])));
});

test('PDF com objetos compactados, girado, com várias páginas e protegido', async () => {
  const mb = '/MediaBox [0 0 680.315 952.441]';
  const z = deflateSync(Buffer.from(`1 0 << /Type /Page ${mb} /Rotate 90 >>`)).toString('latin1');
  const a = await readInfo(enc(`%PDF-1.5\n9 0 obj\n<< /Type /ObjStm /N 1 /First 4 /Length ${z.length} >>\nstream\n${z}\nendstream\nendobj`));
  assert.ok(check(L, a).ok, JSON.stringify(a));
  const b = await readInfo(enc(`%PDF-1.4\n<< /Type /Page ${mb} >>\n<< /Type /Page ${mb} >>`));
  assert.ok(codes(check(L, b)).includes('manyPages'));
  assert.deepEqual(codes(check(L, await readInfo(enc('%PDF-1.4\n/Encrypt 3 0 R')))), ['pdfUnreadable']);
});

test('imagens: resolução e erros comuns', async () => {
  const at = async (wmm, hmm, dpi = 300) => check(L, await readInfo(png(Math.round(wmm / 25.4 * dpi), Math.round(hmm / 25.4 * dpi))));
  const good = await at(336, 240);
  assert.ok(good.ok && codes(good).includes('dpiOk'));
  assert.ok(codes(await at(336, 240, 150)).includes('lowDpi'));
  assert.ok(codes(await at(326, 230)).includes('noBleed'));
  assert.ok(codes(await at(160, 230)).includes('frontOnly'));
  assert.ok(codes(await at(330, 240)).includes('noSpine'));
  assert.ok(codes(await at(300, 300)).includes('sizeWrongImage'));
});

test('JPEG: tamanho e CMYK; arquivo estranho ou cortado', async () => {
  const j = (n) => Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc2, 0, 20, 8, 0x0b, 0x13, 0x0f, 0x81, n, 0, 0, 0]);
  assert.deepEqual(await readInfo(j(4)), { type: 'jpeg', w: 3969, h: 2835, cmyk: true });
  assert.equal((await readInfo(j(3))).cmyk, false);
  for (const b of [[], [0xff, 0xd8], [1, 2, 3, 4, 5, 6]]) assert.equal((await readInfo(Uint8Array.from(b))).type, 'unknown');
});

test('bordas brancas', () => {
  const w = 4, h = 3, d = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let y = 0; y < h; y++) for (let x = 0; x < w - 1; x++) d[(y * w + x) * 4] = 0;
  assert.deepEqual(blankEdges(d, w, h), ['right']);
});

test('SVG no tamanho real', () => assert.match(templateSVG(L), /width="336mm" height="240mm"/));

test('os três idiomas têm os mesmos textos e os mesmos {campos}', () => {
  const fields = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  for (const l of ['es', 'en']) {
    assert.deepEqual(Object.keys(MESSAGES[l]).sort(), Object.keys(MESSAGES.pt).sort());
    for (const k in MESSAGES.pt) assert.equal(fields(MESSAGES[l][k]), fields(MESSAGES.pt[k]), k);
  }
  assert.equal(say('pt', 'dpiOk', { dpi: 300 }), 'Resolução boa: 300 dpi no tamanho impresso.');
});

test('todos os perfis declaram sangria, margem e resolução', () => {
  for (const p of Object.values(PROFILES)) assert.ok(p.bleed > 0 && p.safe > 0 && p.minDpi >= 300);
});

test('comando: gera, confere e devolve o código de saída', () => {
  const dir = mkdtempSync(join(tmpdir(), 'capa-certa-')), out = join(dir, 'g.pdf');
  const cli = fileURLToPath(new URL('../bin/capa-certa.js', import.meta.url));
  const run = (...a) => spawnSync(process.execPath, [cli, ...a], { encoding: 'utf8' });
  const dims = ['--profile', 'uiclap', '--width', '160', '--height', '230', '--spine'];
  try {
    assert.equal(run('template', ...dims, '6', '--out', out).status, 0);
    assert.ok(readFileSync(out).length > 1000);
    assert.equal(run('check', out, ...dims, '6').status, 0);
    assert.equal(run('check', out, ...dims, '9').status, 1);
    assert.equal(run('template', ...dims, 'abc', '--out', out).status, 2);
    assert.equal(run('nada').status, 2);
  } finally { rmSync(dir, { recursive: true }); }
});
