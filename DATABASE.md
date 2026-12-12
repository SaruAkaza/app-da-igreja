# Dados do Maná

Use PostgreSQL 16 dedicado. No Compose, o banco e o usuário se chamam `mana`, o serviço é `db` e o volume lógico é `mana_pgdata`. A API usa `PGHOST`, `PGDATABASE`, `PGUSER` e `PGPASSWORD`. Fora da stack, também aceita `DATABASE_URL`.

## Antes da atualização

- Configure `POSTGRES_PASSWORD` com a senha efetiva da função existente e `ADMIN_TOKEN` com uma chave administrativa exclusiva no ambiente do Portainer. A versão 1.2.0 retira os valores padrão. Se credenciais antigas vieram do Compose, substitua-as de forma coordenada no banco e na stack. Alterar a variável de um volume inicializado não altera a senha armazenada pelo PostgreSQL.
- Confirme o volume montado em `/var/lib/postgresql/data` e registre a referência anterior. Preserve o nome da stack e a montagem ao reconstruir o aplicativo.
- Na inicialização, `ensureSchema` em `server/node-server.mjs` cria estruturas ausentes, acrescenta colunas de vínculo e atualiza a visão de relatórios. O SQL de `migrations/` pertence ao D1.

## Dados persistidos

| Local | Conteúdo |
| --- | --- |
| Navegador | Histórico por dia, lições, erros, preferências, capítulos, reflexões e segredo local do aluno |
| `quiz_feedback` | Avaliações voluntárias, com um registro por sessão |
| `feedback_por_licao` | Visão de dificuldade, utilidade, acertos e duração |
| `leaders` | Líder, convite atual e situação do acompanhamento |
| `discipleship_progress` | Nome e identificador do aluno, vínculo, verificadores, XP, sequência e totais de lições e devocionais |
| `request_limits` | Contadores temporários por operação |
| `admin_accounts` | E-mail, hash scrypt da senha e versão de sessão de quem acessa o painel |

Um perfil anterior com líder digitado por nome precisa de um convite para iniciar o novo vínculo. O navegador preserva o histórico local. O servidor reconhece o convite original de um aluno vinculado por meio de `invite_hash` e `secret_hash` e consulta se o líder está ativo. Renovar o código impede novas adesões pelo anterior.

## Cópia e recuperação

Antes de publicar, gere uma cópia em formato personalizado com `pg_dump` do PostgreSQL 16. Exemplo em um host Docker com acesso ao contêiner e uma pasta protegida para o arquivo.

```sh
docker exec mana-db pg_dump -U mana -d mana -Fc -f /tmp/mana-pre-1.2.0.dump
docker cp mana-db:/tmp/mana-pre-1.2.0.dump ./mana-pre-1.2.0.dump
pg_restore --list ./mana-pre-1.2.0.dump
```

Guarde a cópia cifrada fora do servidor e remova a cópia temporária do contêiner depois de verificar o arquivo. Para ensaiar a recuperação, crie uma base vazia em um ambiente isolado e configure as variáveis de conexão do cliente para esse ambiente.

```sh
pg_restore --exit-on-error --no-owner --no-privileges -d mana_restauracao ./mana-pre-1.2.0.dump
```

Compare contagens e datas com a origem. Confira o painel e o vínculo de teste nessa cópia antes de registrar que a restauração passou. A rotina automática de backup ainda depende de configuração no servidor.
