// Capa Certa: medidas, gabarito e conferência de capas de livro impresso.
// Sem dependências. Roda no navegador e no Node 20+. Todas as medidas em milímetros.

const IN = 25.4;
const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

/**
 * Perfis de gráfica. Só entram valores com fonte conhecida (ver docs/perfis.md).
 * barcode: caixa reservada na contracapa, no canto inferior junto à lombada;
 * offset = distância da caixa até a lombada e até o corte de baixo.
 */
export const PROFILES = {
  uiclap: { name: 'UICLAP', bleed: 5, safe: 10, minDpi: 300, barcode: { w: 60, h: 40, offset: 10 } },
  kdp: {
    name: 'Amazon KDP', bleed: 0.125 * IN, safe: 0.25 * IN, minDpi: 300,
    barcode: { w: 2 * IN, h: 1.2 * IN, offset: 0.25 * IN },
    minPages: 24, spineTextMinPages: 80,
    papers: { white: 0.002252 * IN, cream: 0.0025 * IN, 'standard-color': 0.002252 * IN, 'premium-color': 0.002347 * IN },
  },
  custom: { name: 'Custom', bleed: 5, safe: 10, minDpi: 300, barcode: { w: 50, h: 30, offset: 10 } },
};

export class SpecError extends Error {
  constructor(code, params = {}) { super(code); this.name = 'SpecError'; this.code = code; this.params = params; }
}

/** Lombada = páginas x espessura por página (uma folha tem duas páginas). */
export function spineFromPages(pages, mmPerPage) {
  if (!Number.isInteger(pages) || pages <= 0) throw new SpecError('invalidPages');
  if (!(mmPerPage > 0)) throw new SpecError('invalidPaper');
  return pages * mmPerPage;
}

/**
 * Calcula a capa aberta: contracapa + lombada + capa.
 * spec: { profile, width, height, spine | (pages + paper) | (pages + mmPerPage), bleed?, safe?, barcode? }
 */
export function layout(spec) {
  const p = PROFILES[spec.profile ?? 'custom'];
  if (!p) throw new SpecError('invalidProfile', { profile: spec.profile });
  const { width, height, pages } = spec;
  const bleed = spec.bleed ?? p.bleed, safe = spec.safe ?? p.safe;
  for (const [k, v] of Object.entries({ width, height })) {
    if (!(v >= 50 && v <= 1000)) throw new SpecError('invalidSize', { field: k });
  }
  if (!(bleed >= 0 && bleed <= 30) || !(safe >= 0 && safe < Math.min(width, height) / 2)) throw new SpecError('invalidMargins');
  if (pages !== undefined && p.minPages && pages < p.minPages) throw new SpecError('tooFewPages', { min: p.minPages });

  let spine = spec.spine;
  if (spine === undefined) {
    if (pages === undefined) throw new SpecError('missingSpine');
    const mm = spec.mmPerPage ?? p.papers?.[spec.paper];
    if (mm === undefined) throw new SpecError(p.papers ? 'invalidPaper' : 'missingSpine');
    spine = spineFromPages(pages, mm);
  }
  if (!(spine > 0 && spine <= 150)) throw new SpecError('invalidSpine');

  const total = { w: 2 * bleed + 2 * width + spine, h: 2 * bleed + height };
  const panel = (x, w) => ({ x, y: bleed, w, h: height });
  const inset = (r, m) => ({ x: r.x + m, y: r.y + m, w: r.w - 2 * m, h: r.h - 2 * m });
  const back = panel(bleed, width), spineBox = panel(bleed + width, spine), front = panel(bleed + width + spine, width);
  let barcode = null;
  if (spec.barcode !== false) {
    const b = spec.barcode ?? p.barcode;
    barcode = { x: back.x + width - b.offset - b.w, y: back.y + height - b.offset - b.h, w: b.w, h: b.h };
    if (barcode.x < back.x || barcode.y < back.y) barcode = null; // livro pequeno demais para a caixa
  }
  return {
    profile: spec.profile ?? 'custom', trim: { w: width, h: height }, spine, bleed, safe, pages: pages ?? null,
    minDpi: p.minDpi, total, back, spineBox, front,
    safeBack: inset(back, safe), safeFront: inset(front, safe), barcode,
    spineText: !(p.spineTextMinPages && pages !== undefined && pages < p.spineTextMinPages),
    pixels: (dpi) => ({ w: Math.round(total.w / IN * dpi), h: Math.round(total.h / IN * dpi) }),
  };
}

// ---------- Gabarito ----------
const LABELS = {
  pt: { back: 'CONTRACAPA', front: 'CAPA', barcode: 'ESPAÇO DO ISBN', total: 'Arquivo', trim: 'corte', bleed: 'sangria', safe: 'margem de segurança', spine: 'lombada' },
  es: { back: 'CONTRACUBIERTA', front: 'CUBIERTA', barcode: 'ESPACIO DEL ISBN', total: 'Archivo', trim: 'corte', bleed: 'sangrado', safe: 'margen de seguridad', spine: 'lomo' },
  en: { back: 'BACK COVER', front: 'FRONT COVER', barcode: 'ISBN AREA', total: 'File', trim: 'trim', bleed: 'bleed', safe: 'safe margin', spine: 'spine' },
};

const f = (n) => String(round(n, 3));
const COL = { bleed: '#f7c9c4', trim: '#d0021b', safe: '#1467c8', grey: '#d9dde3', text: '#333333', paper: '#ffffff' };

/** Lista de formas do gabarito; o SVG e o PDF desenham a mesma lista. */
function shapes(L, lang) {
  const t = LABELS[lang] ?? LABELS.en;
  const rect = (r, o) => ({ k: 'rect', ...r, ...o });
  const mid = (r) => r.x + r.w / 2;
  const small = Math.min(4, L.trim.w / 38);
  const out = [
    rect({ x: 0, y: 0, ...L.total }, { fill: COL.bleed }),
    rect(L.back, { fill: COL.paper }), rect(L.front, { fill: COL.paper }), rect(L.spineBox, { fill: COL.grey }),
    rect({ x: L.bleed, y: L.bleed, w: L.total.w - 2 * L.bleed, h: L.trim.h }, { stroke: COL.trim, sw: 0.3 }),
    rect(L.spineBox, { stroke: COL.trim, sw: 0.2 }),
    rect(L.safeBack, { stroke: COL.safe, sw: 0.3, dash: true }), rect(L.safeFront, { stroke: COL.safe, sw: 0.3, dash: true }),
  ];
  if (L.barcode) out.push(rect(L.barcode, { fill: COL.grey }), { k: 'text', x: mid(L.barcode), y: L.barcode.y + L.barcode.h / 2 + 1, size: Math.min(3.5, L.barcode.w / 12), s: t.barcode });
  const y = L.bleed + L.trim.h * 0.4;
  out.push({ k: 'text', x: mid(L.back), y, size: small * 2, s: t.back }, { k: 'text', x: mid(L.front), y, size: small * 2, s: t.front });
  const info = [
    `${t.total}: ${f(round(L.total.w))} x ${f(round(L.total.h))} mm`,
    `${t.trim}: ${f(round(L.trim.w))} x ${f(round(L.trim.h))} mm`,
    `${t.spine}: ${f(round(L.spine))} mm`,
    `${t.bleed}: ${f(round(L.bleed))} mm`,
    `${t.safe}: ${f(round(L.safe))} mm`,
  ];
  info.forEach((s, i) => out.push({ k: 'text', x: mid(L.front), y: y + small * (3 + i * 1.6), size: small, s }));
  return out;
}

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Gabarito em SVG, no tamanho real. guidesOnly deixa só as linhas, para pôr por cima da arte. */
export function templateSVG(L, { lang = 'pt', guidesOnly = false } = {}) {
  let list = shapes(L, lang);
  if (guidesOnly) {
    list = list.filter((s) => s.stroke);
    if (L.barcode) list.push({ k: 'rect', ...L.barcode, stroke: COL.trim, sw: 0.4 });
    // contorno branco por baixo: as linhas aparecem em arte clara ou escura
    list = list.flatMap((r) => [{ ...r, stroke: COL.paper, sw: r.sw + 0.7, dash: false }, { ...r, sw: r.sw + 0.2 }]);
  }
  const body = list.map((s) => s.k === 'rect'
    ? `<rect x="${f(s.x)}" y="${f(s.y)}" width="${f(s.w)}" height="${f(s.h)}" fill="${s.fill ?? 'none'}"${s.stroke ? ` stroke="${s.stroke}" stroke-width="${s.sw}"` : ''}${s.dash ? ' stroke-dasharray="2 1.5"' : ''}/>`
    : `<text x="${f(s.x)}" y="${f(s.y)}" font-size="${f(s.size)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" fill="${COL.text}">${esc(s.s)}</text>`).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f(L.total.w)}mm" height="${f(L.total.h)}mm" viewBox="0 0 ${f(L.total.w)} ${f(L.total.h)}">\n${body}\n</svg>\n`;
}

// Larguras da Helvetica (milésimos do corpo), só para centralizar os rótulos.
function helveticaWidth(s) {
  let w = 0;
  for (const c of s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) {
    w += /[ .,:ijlI]/.test(c) ? 260 : /[ftr]/.test(c) ? 300 : /[mwMW]/.test(c) ? 850 : /[A-Z]/.test(c) ? 690 : 550;
  }
  return w / 1000;
}

const latin1 = (s) => Uint8Array.from(s, (c) => { const n = c.charCodeAt(0); return n < 256 ? n : 63; });

/** Gabarito em PDF vetorial, com MediaBox, BleedBox e TrimBox exatos. Devolve Uint8Array. */
export function templatePDF(L, { lang = 'pt' } = {}) {
  const pt = 72 / IN, H = L.total.h;
  const n = (mm) => round(mm * pt, 3);
  const rgb = (hex) => [1, 3, 5].map((i) => round(parseInt(hex.slice(i, i + 2), 16) / 255, 3)).join(' ');
  const ops = shapes(L, lang).map((s) => {
    if (s.k === 'text') {
      const x = s.x - helveticaWidth(s.s) * s.size / 2;
      return `BT ${rgb(COL.text)} rg /F1 ${n(s.size)} Tf ${n(x)} ${n(H - s.y)} Td (${s.s.replace(/[\\()]/g, '\\$&')}) Tj ET`;
    }
    const r = `${n(s.x)} ${n(H - s.y - s.h)} ${n(s.w)} ${n(s.h)} re`;
    return s.stroke ? `${rgb(s.stroke)} RG ${n(s.sw)} w [${s.dash ? '5.67 4.25' : ''}] 0 d ${r} S` : `${rgb(s.fill)} rg ${r} f`;
  }).join('\n');
  const media = `[0 0 ${n(L.total.w)} ${n(H)}]`;
  const b = L.bleed;
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox ${media} /BleedBox ${media} /TrimBox [${n(b)} ${n(b)} ${n(L.total.w - b)} ${n(H - b)}] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>`,
    `<< /Length ${ops.length} >>\nstream\n${ops}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  ];
  let pdf = '%PDF-1.4\n';
  const at = objs.map((o, i) => { const pos = pdf.length; pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; return pos; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((a) => `${String(a).padStart(10, '0')} 00000 n \n`).join('')}`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return latin1(pdf);
}

// ---------- Leitura do arquivo ----------
/** Lê tamanho e tipo de um PNG, JPEG ou PDF. Devolve { type, w, h, ... } ou { type: 'unknown' }. */
export async function readInfo(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length > 24 && v.getUint32(0) === 0x89504e47) return { type: 'png', w: v.getUint32(16), h: v.getUint32(20) };
  if (bytes.length > 4 && v.getUint16(0) === 0xffd8) return readJPEG(v);
  if (bytes.length > 5 && String.fromCharCode(...bytes.subarray(0, 5)) === '%PDF-') return readPDF(bytes);
  return { type: 'unknown' };
}

function readJPEG(v) {
  let i = 2;
  while (i + 9 < v.byteLength) {
    if (v.getUint8(i) !== 0xff) return { type: 'unknown' };
    const m = v.getUint8(i + 1);
    if (m === 0xff) { i++; continue; }
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) {
      return { type: 'jpeg', h: v.getUint16(i + 5), w: v.getUint16(i + 7), cmyk: v.getUint8(i + 9) === 4 };
    }
    i += 2 + v.getUint16(i + 2);
  }
  return { type: 'unknown' };
}

async function readPDF(bytes) {
  const text = new TextDecoder('latin1').decode(bytes);
  if (/\/Encrypt\s+\d+\s+\d+\s+R/.test(text)) return { type: 'pdf', unreadable: true };
  // Objetos fora de streams + objetos guardados em streams compactados (PDF 1.5+).
  let src = text.replace(/stream\r?\n[\s\S]*?endstream/g, '');
  const re = /<<((?:(?!endobj|stream)[\s\S])*?\/Type\s*\/ObjStm(?:(?!endobj|stream)[\s\S])*?)>>\s*stream\r?\n/g;
  for (let m; (m = re.exec(text));) {
    const start = m.index + m[0].length;
    const len = m[1].match(/\/Length\s+(\d+)(?!\s+\d+\s+R)/);
    const end = len ? start + +len[1] : text.indexOf('endstream', start);
    try { src += '\n' + await inflate(bytes.subarray(start, end)); } catch { /* stream com outro filtro: ignora */ }
  }
  const boxes = [...src.matchAll(/\/MediaBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/g)].map((m) => m.slice(1).map(Number));
  if (!boxes.length) return { type: 'pdf', unreadable: true };
  const unit = +(src.match(/\/UserUnit\s+([\d.]+)/)?.[1] ?? 1);
  const mm = (a) => Math.abs(a) * unit / 72 * IN;
  let [w, h] = [mm(boxes[0][2] - boxes[0][0]), mm(boxes[0][3] - boxes[0][1])];
  if (/\/Rotate\s+-?(90|270)\b/.test(src)) [w, h] = [h, w];
  const pages = [...src.matchAll(/\/Type\s*\/Page(?![A-Za-z])/g)].length || 1;
  return { type: 'pdf', w, h, pages };
}

async function inflate(data) {
  const s = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new TextDecoder('latin1').decode(await new Response(s).arrayBuffer());
}

// ---------- Conferência ----------
/**
 * Compara o arquivo com a capa calculada. Devolve { ok, dpi, issues: [{ level, code, params }] }.
 * level: 'error' (a gráfica deve recusar ou cortar errado), 'warn' (olhe antes de enviar), 'ok'.
 */
export function check(L, info, { toleranceMm = 0.5 } = {}) {
  const issues = [];
  const add = (level, code, params = {}) => issues.push({ level, code, params });
  const need = { needW: round(L.total.w), needH: round(L.total.h) };
  let dpi = null;

  if (info.type === 'unknown') add('error', 'unknownFile');
  else if (info.type === 'pdf') {
    if (info.unreadable) add('warn', 'pdfUnreadable');
    else {
      const near = (w, h) => Math.abs(info.w - w) <= toleranceMm && Math.abs(info.h - h) <= toleranceMm;
      const got = { w: round(info.w), h: round(info.h), ...need };
      if (near(L.total.w, L.total.h)) add('ok', 'sizeOk', got);
      else add('error', wrongKind(L, near) ?? 'sizeWrong', got);
      if (info.pages > 1) add('error', 'manyPages', { pages: info.pages });
      add('warn', 'pdfImages', { min: L.minDpi });
    }
  } else {
    // Imagem não tem tamanho em mm: compara a proporção e calcula a resolução que resulta.
    const near = (w, h) => Math.abs(info.w * h / info.h - w) <= Math.max(toleranceMm, 2 * h / info.h);
    const got = { w: info.w, h: info.h, ...need };
    if (near(L.total.w, L.total.h)) {
      add('ok', 'ratioOk', got);
      dpi = Math.min(info.w / L.total.w, info.h / L.total.h) * IN;
      const px = L.pixels(L.minDpi), shown = Math.floor(dpi + 0.5);
      if (shown < L.minDpi) add('error', 'lowDpi', { dpi: shown, min: L.minDpi, pxW: px.w, pxH: px.h });
      else add('ok', 'dpiOk', { dpi: shown });
      add('warn', 'enlarged');
    } else add('error', wrongKind(L, near) ?? 'sizeWrongImage', got);
    if (info.type === 'png' || info.cmyk === false) add('warn', 'rgb');
  }
  if (!L.spineText) add('warn', 'noSpineText', { min: PROFILES[L.profile].spineTextMinPages });
  return { ok: !issues.some((i) => i.level === 'error'), dpi, issues };
}

function wrongKind(L, near) {
  const { w, h } = L.trim, b = 2 * L.bleed;
  if (near(w, h) || near(w + b, h + b)) return 'frontOnly';
  if (b > 0 && near(L.total.w - b, L.total.h - b)) return 'noBleed';
  if (near(2 * w + b, h + b) || near(2 * w, h)) return 'noSpine';
  return null;
}

/** Bordas quase brancas (o fundo pode não chegar ao fim da sangria). rgba: pixels de um canvas. */
export function blankEdges(rgba, w, h) {
  const white = (x, y) => { const i = (y * w + x) * 4; return rgba[i + 3] < 10 || (rgba[i] > 248 && rgba[i + 1] > 248 && rgba[i + 2] > 248); };
  const all = (n, at) => { for (let i = 0; i < n; i++) if (!white(...at(i))) return false; return true; };
  return Object.entries({
    top: [w, (i) => [i, 0]], bottom: [w, (i) => [i, h - 1]], left: [h, (i) => [0, i]], right: [h, (i) => [w - 1, i]],
  }).filter(([, [n, at]]) => all(n, at)).map(([k]) => k);
}
