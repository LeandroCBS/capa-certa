# Como ajudar

Escreva em português, espanhol ou inglês.

**Sem programar:** conte as medidas da sua gráfica (sangria, margem de segurança, caixa do ISBN, regra da lombada), sempre com o link ou o gabarito de onde vieram. Ou conte um caso em que a conferência errou.

**Programando:**

1. Edite `src/` ou `web/`. Não edite `capa-certa.html` à mão: ele é gerado.
2. Rode `npm run build` e depois `npm test`.
3. Abra o pull request com uma mudança por vez e um teste para ela.

Regras do projeto:

- Medida sem fonte não entra. Registre a origem em `docs/perfis.md`.
- Sem dependências, e nenhum arquivo do autor sai do computador.
- Todo texto novo entra nos três idiomas (`src/messages.js` e `web/app.js`).
- Não envie capas, fotos ou livros de outras pessoas como exemplo.
