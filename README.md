# Maná — Jornada Bíblica

Aplicação bíblica interativa em português inspirada em mecânicas de aprendizagem contínua (trilha linear, sequência diária, lições curtas com retorno imediato, XP, revisão e conquistas).

## Recursos

- **4 unidades e 12 lições (48 exercícios):** do Gênesis ao início da igreja em Atos, com leitura breve, reflexão e questões de múltipla escolha e ordenação.
- **Progresso local:** XP, sequência diária, revisão de erros, desafio do dia, conquistas e preferência de tema.
- **Devocional:** catálogo de 66 livros e 1.189 capítulos. A pessoa lê na Bíblia de sua preferência e registra a reflexão no navegador.
- **Discipulado opcional:** um convite vincula o navegador a um líder. O servidor recebe o nome e os totais de estudo. As anotações pessoais ficam no dispositivo.
- **Painel em `/admin/`:** gestão de líderes, acompanhamento de alunos, filtros de avaliações e exportação CSV.

## Desenvolvimento local com Node.js e PostgreSQL

Use Node.js 22.13 ou mais recente e PostgreSQL 16. Execute `npm ci` e `npm test`. Para iniciar a API, configure `DATABASE_URL` de desenvolvimento e uma chave local `ADMIN_TOKEN`. O servidor também aceita as variáveis nativas do PostgreSQL descritas em [DATABASE.md](DATABASE.md).

```powershell
$env:HOST = '127.0.0.1'
$env:PORT = '3000'
npm start
```

Abra [a jornada](http://127.0.0.1:3000/) e [o painel](http://127.0.0.1:3000/admin/). Sem banco, o servidor ainda permite visualizar a interface e devolve HTTP 503 na verificação de saúde. Para validar o fluxo completo em uma base descartável, configure `MANA_TEST_DATABASE_URL` e execute `npm run test:postgres`.

## Deploy com Docker / Portainer

Na stack `mana-app`, configure `POSTGRES_PASSWORD` e `ADMIN_TOKEN` no ambiente. Para uma instalação existente, confira a senha atual do banco e o volume antes de atualizar. Siga [o procedimento de publicação e retorno](ARCHITECTURE.md) e [a validação](QA.md).

```bash
docker compose config --quiet
docker compose up -d --build
```

## Estrutura do projeto

- `dist/` — Front-end estático (`index.html`, `app.js`, `content.js`, `style.css`) e painel `/admin/`
- `server/node-server.mjs` — Serviço principal, API e inicialização do PostgreSQL
- `server/worker.mjs` — Validação de avaliações e alternativa legada de publicação em Cloudflare D1
- `migrations/` — SQL exclusivo do D1. Os comandos Wrangler, `npm run dev`, `npm run feedback:export` e `Publicar-Mana.cmd` pertencem a esse fluxo legado, que cobre avaliações e não possui o discipulado do Node.
- `tests/` — Testes automatizados (`node --test`)
- `scripts/` — Scripts de publicação e exportação de feedback

Consulte [as mudanças](CHANGELOG.md), [o diagrama](Mana-Biblico.mmd) e [as próximas entregas](ROADMAP.md).

## Licença

MIT — [Matheus Izaias (@SaruAkaza)](LICENSE)
