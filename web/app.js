import { layout, templateSVG, templatePDF, readInfo, check, blankEdges, PROFILES, SpecError } from '../src/core.js';
import { say } from '../src/messages.js';

const UI = {
  pt: { tagline: 'Gabarito e conferência de capas de livro impresso', book: 'Seu livro', printer: 'Gráfica', other: 'Outra gráfica', format: 'Formato', another: 'Outro tamanho', width: 'Largura (mm)', height: 'Altura (mm)', spine: 'Lombada (mm)', spineHint: 'A gráfica mostra esse valor depois que você envia o miolo.', pages: 'Páginas', paper: 'Papel', white: 'Branco', cream: 'Creme', stdColor: 'Cor padrão', premColor: 'Cor premium', bleed: 'Sangria (mm)', safe: 'Margem de segurança (mm)', profileHint: 'Confirme as medidas com a gráfica antes de imprimir.', template: 'Gabarito', getPdf: 'Baixar em PDF', getSvg: 'Baixar em SVG', checkTitle: 'Conferir a capa pronta', dropHint: 'Arraste o arquivo para cá ou escolha. Ele não sai do seu computador.', choose: 'Escolher PNG, JPG ou PDF', clear: 'Remover' },
  es: { tagline: 'Plantilla y revisión de cubiertas de libro impreso', book: 'Su libro', printer: 'Imprenta', other: 'Otra imprenta', format: 'Formato', another: 'Otro tamaño', width: 'Ancho (mm)', height: 'Alto (mm)', spine: 'Lomo (mm)', spineHint: 'La imprenta muestra ese valor después de subir el interior.', pages: 'Páginas', paper: 'Papel', white: 'Blanco', cream: 'Crema', stdColor: 'Color estándar', premColor: 'Color premium', bleed: 'Sangrado (mm)', safe: 'Margen de seguridad (mm)', profileHint: 'Confirme las medidas con la imprenta antes de imprimir.', template: 'Plantilla', getPdf: 'Descargar en PDF', getSvg: 'Descargar en SVG', checkTitle: 'Revisar la cubierta terminada', dropHint: 'Arrastre el archivo aquí o elíjalo. No sale de su computadora.', choose: 'Elegir PNG, JPG o PDF', clear: 'Quitar' },
  en: { tagline: 'Templates and checks for printed book covers', book: 'Your book', printer: 'Printer', other: 'Another printer', format: 'Format', another: 'Another size', width: 'Width (mm)', height: 'Height (mm)', spine: 'Spine (mm)', spineHint: 'The printer shows it after you upload the interior.', pages: 'Pages', paper: 'Paper', white: 'White', cream: 'Cream', stdColor: 'Standard color', premColor: 'Premium color', bleed: 'Bleed (mm)', safe: 'Safe margin (mm)', profileHint: 'Confirm the measurements with your printer before printing.', template: 'Template', getPdf: 'Download PDF', getSvg: 'Download SVG', checkTitle: 'Check the finished cover', dropHint: 'Drag the file here or choose it. It never leaves your computer.', choose: 'Choose PNG, JPG or PDF', clear: 'Remove' },
};
const $ = (id) => document.getElementById(id);
const num = (id) => ($(id).value.trim() === '' ? NaN : Number($(id).value.replace(',', '.')));
let lang = ['pt', 'es', 'en'].find((l) => navigator.language.startsWith(l)) ?? 'en';
let L = null, art = null; // art: { name, info, url, edges }
let loading = 0;

function profileDefaults() {
  const p = PROFILES[$('profile').value];
  $('bleed').value = Math.round(p.bleed * 1000) / 1000;
  $('safe').value = Math.round(p.safe * 1000) / 1000;
}

function render() {
  document.documentElement.lang = lang === 'pt' ? 'pt-BR' : lang;
  document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = UI[lang][e.dataset.t]; });
  const profile = $('profile').value, kdp = !!PROFILES[profile].papers;
  $('bySpine').hidden = kdp; $('byPages').hidden = !kdp;
  $('dims').hidden = $('format').value !== '';
  if ($('format').value) [$('width').value, $('height').value] = $('format').value.split('x');
  const spec = { profile, width: num('width'), height: num('height'), bleed: num('bleed'), safe: num('safe'),
    ...(kdp ? { pages: num('pages'), paper: $('paper').value } : { spine: num('spine') }) };
  try {
    L = layout(spec);
    $('problem').hidden = true;
  } catch (e) {
    if (!(e instanceof SpecError)) throw e;
    L = null;
    $('problem').textContent = say(lang, e.code, e.params);
    $('problem').hidden = false;
  }
  $('good').hidden = !L;
  if (L) {
    const px = L.pixels(L.minDpi), n = (v) => v.toLocaleString(lang, { maximumFractionDigits: 2 });
    $('size').textContent = `${n(L.total.w)} x ${n(L.total.h)} mm (${px.w} x ${px.h} px, ${L.minDpi} dpi)`;
    $('stage').innerHTML = templateSVG(L, { lang, guidesOnly: !!art?.url });
    const svg = $('stage').firstElementChild;
    svg.removeAttribute('width'); svg.removeAttribute('height');
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', UI[lang].template);
    if (art?.url) {
      const img = new Image(); img.src = art.url; img.alt = '';
      $('stage').prepend(img); svg.style.position = 'relative';
    }
  }
  results();
}

function results() {
  const ul = $('results');
  ul.replaceChildren(); $('verdict').textContent = '';
  $('name').textContent = art?.name ?? ''; $('clear').hidden = !art;
  if (!art || !L) return;
  const r = check(L, art.info);
  if (art.edges?.length) r.issues.push({ level: 'warn', code: 'blankEdges', params: { edges: art.edges.map((e) => say(lang, e)).join(', ') } });
  $('verdict').textContent = say(lang, r.ok ? 'passed' : 'failed');
  for (const i of r.issues) {
    const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span');
    li.className = i.level; b.textContent = { ok: '✓', warn: '!', error: '✕' }[i.level]; s.textContent = say(lang, i.code, i.params);
    li.append(b, s); ul.append(li);
  }
}

function clearArt() { loading++; if (art?.url) URL.revokeObjectURL(art.url); art = null; }

async function open(file) {
  if (!file) return;
  clearArt();
  const mine = loading;
  const next = { name: file.name, info: await readInfo(new Uint8Array(await file.arrayBuffer())) };
  if (next.info.type === 'png' || next.info.type === 'jpeg') {
    const url = URL.createObjectURL(file), img = new Image();
    img.src = url;
    try {
      await img.decode();
      const k = Math.min(1, 800 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
      next.edges = blankEdges(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
      next.url = url;
    } catch { URL.revokeObjectURL(url); next.info = { type: 'unknown' }; }
  }
  if (mine !== loading) { if (next.url) URL.revokeObjectURL(next.url); return; } // outro arquivo chegou antes
  art = next;
  render();
}

function save(data, type, ext) {
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([data], { type }));
  a.href = url; a.download = `capa-certa-${L.trim.w}x${L.trim.h}-${Math.round(L.spine * 100) / 100}mm.${ext}`;
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$('lang').value = lang;
$('lang').onchange = () => { lang = $('lang').value; render(); };
$('profile').onchange = () => { profileDefaults(); render(); };
$('form').oninput = (e) => { if (e.target.id !== 'profile') render(); };
$('form').onsubmit = (e) => e.preventDefault();
$('pdf').onclick = () => save(templatePDF(L, { lang }), 'application/pdf', 'pdf');
$('svg').onclick = () => save(templateSVG(L, { lang }), 'image/svg+xml', 'svg');
$('file').onchange = (e) => { open(e.target.files[0]); e.target.value = ''; };
$('clear').onclick = () => { clearArt(); render(); $('file').focus(); };
for (const ev of ['dragover', 'drop']) window.addEventListener(ev, (e) => e.preventDefault());
$('drop').ondragover = () => $('drop').classList.add('over');
$('drop').ondragleave = () => $('drop').classList.remove('over');
$('drop').ondrop = (e) => { $('drop').classList.remove('over'); open(e.dataTransfer.files[0]); };
profileDefaults();
render();
