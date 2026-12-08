# Maná — Jornada Bíblica

Aplicação bíblica interativa em português inspirada em mecânicas de aprendizagem contínua (trilha linear, sequência diária, lições curtas com retorno imediato, XP, revisão e conquistas).

## Recursos

- **4 unidades e 12 lições (48 exercícios):** do Gênesis ao início da igreja em Atos, com leitura breve, reflexão e questões de múltipla escolha e ordenação.
- **Progresso local:** XP, sequência diária, revisão espaçada e conquistas salvos no navegador, sem necessidade de login.
- **Feedback opcional:** envio voluntário ao final do quiz armazenado em Cloudflare D1, com painel administrativo em `/admin/` e exportação CSV.

## Desenvolvimento local

```bash
npm ci
npm run db:local
```

Crie um arquivo `.dev.vars` na raiz com um token apenas para desenvolvimento:

```env
ADMIN_TOKEN=dev-token-local
```

Inicie o servidor local e rode os testes:

```bash
npm run dev
npm test
```

## Publicação na Cloudflare

Execute `Publicar-Mana.cmd` no Windows para autenticar no Wrangler, criar o banco D1, aplicar as migrações e publicar o Worker.

## Deploy com Docker / Portainer

O front-end estático (`dist/`) pode ser executado diretamente em qualquer servidor Nginx/Docker:

```bash
docker compose up -d --build
```

## Estrutura do projeto

- `dist/` — Front-end estático (`index.html`, `app.js`, `content.js`, `style.css`) e painel `/admin/`
- `server/worker.mjs` — Cloudflare Worker para assets, API de feedback e painel administrativo
- `migrations/` — Migrações SQL do Cloudflare D1
- `tests/` — Testes automatizados (`node --test`)
- `scripts/` — Scripts de publicação e exportação de feedback

## Licença

MIT — [Matheus Izaias (@SaruAkaza)](LICENSE)
