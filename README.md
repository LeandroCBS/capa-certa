# Capa Certa

Gabarito e conferência de capas de livro impresso, para autores independentes.
[Español](README.es.md) · [English](README.en.md)

A capa de um livro impresso é um arquivo só: contracapa, lombada e capa, com sangria em volta. O Capa Certa calcula esse tamanho, gera o gabarito e confere a arte pronta antes de você enviar para a gráfica.

## Para autores

**Use agora:** https://leandrocbs.github.io/capa-certa/

Se preferir usar sem internet, baixe o arquivo `capa-certa.html` e abra com dois cliques. Nos dois casos, a sua capa não sai do seu aparelho.

1. Escolha a gráfica e o formato do livro.
2. Informe a lombada. Na UICLAP, o valor aparece depois que você envia o miolo. Na Amazon KDP, informe páginas e papel.
3. Baixe o gabarito em PDF ou SVG e monte a arte por cima dele. Apague o gabarito antes de exportar.
4. Escolha a capa pronta (PNG, JPG ou PDF) para conferir.

### O que ele encontra

- tamanho ou proporção errada
- falta de sangria, de lombada ou de contracapa
- resolução abaixo de 300 dpi (PNG e JPG)
- borda branca onde o fundo deveria ir até o fim (PNG e JPG, só na página)
- PDF com mais de uma página

### O que ele não vê

- foto pequena ampliada dentro da arte
- resolução das fotos dentro de um PDF
- texto fora da margem de segurança: a página mostra as linhas sobre PNG e JPG, e você confere a olho

As medidas podem mudar. Confirme com a gráfica e peça uma prova impressa. A origem de cada medida está em [docs/perfis.md](docs/perfis.md). Este projeto não tem ligação com a UICLAP nem com a Amazon.

## Para programadores

Node 20 ou mais novo, sem dependências. O pacote ainda não está no npm; use a partir da pasta do projeto.

```sh
node bin/capa-certa.js template --profile uiclap --width 160 --height 230 --spine 6 --out gabarito.pdf
node bin/capa-certa.js check capa.pdf --profile uiclap --width 160 --height 230 --spine 6
```

```js
import { layout, readInfo, check } from './src/core.js';
const capa = layout({ profile: 'uiclap', width: 160, height: 230, spine: 6 });
const resultado = check(capa, await readInfo(bytes)); // { ok, dpi, issues }
```

Quer ajudar? Veja [CONTRIBUTING.md](CONTRIBUTING.md). Medidas de outras gráficas são muito bem-vindas.

Licença [MIT](LICENSE).
