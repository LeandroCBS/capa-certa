# Capa Certa

Templates and preflight checks for printed book covers, made for self-publishing authors. The name is Portuguese for "the right cover".
[Português](README.md) · [Español](README.es.md)

A printed cover is one file: back cover, spine and front cover, with bleed around it. Capa Certa works out that size, draws the template and checks the finished artwork before you send it to the printer.

## For authors

**Use it now:** https://leandrocbs.github.io/capa-certa/

To use it offline, download `capa-certa.html` and double-click it. Either way, your cover never leaves your device.

1. Choose the printer and the book format.
2. Enter the spine. UICLAP shows it after you upload the interior. For Amazon KDP, enter pages and paper.
3. Download the template as PDF or SVG and place your artwork over it. Remove the template before exporting.
4. Choose the finished cover (PNG, JPG or PDF) to check it.

**It finds:** wrong size or proportions; missing bleed, spine or back cover; resolution under 300 dpi (PNG and JPG); white borders (PNG and JPG, page only); PDFs with more than one page.

**It cannot see:** a small photo enlarged inside the artwork; the resolution of photos inside a PDF; text outside the safe margin (the page draws the guides over PNG and JPG so you can check by eye).

Measurements can change. Confirm them with your printer and order a printed proof. Sources are in [docs/perfis.md](docs/perfis.md). Not affiliated with UICLAP or Amazon.

## For developers

Node 20 or newer, no dependencies. Not on npm yet; run it from the project folder.

```sh
node bin/capa-certa.js template --profile kdp --width 152.4 --height 228.6 --pages 200 --paper cream --lang en --out template.pdf
node bin/capa-certa.js check cover.pdf --profile kdp --width 152.4 --height 228.6 --pages 200 --paper cream --lang en
```

`check` exits with 0 (no errors), 1 (the cover has errors) or 2 (invalid use).

```js
import { layout, readInfo, check, templatePDF } from './src/core.js';
const cover = layout({ profile: 'uiclap', width: 160, height: 230, spine: 6 });
const result = check(cover, await readInfo(bytes)); // { ok, dpi, issues }
```

If you only need KDP geometry, see also `kdp-cover-math` (npm) and `kdpcover` (LaTeX).

[MIT](LICENSE) license. See [CONTRIBUTING.md](CONTRIBUTING.md).
