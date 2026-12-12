# Continuidade do Maná · 1.2.0

Base da entrega em `main` no commit `eda8210`. A branch de preparação é `release/v1.2.0`. Consulte o histórico no [CHANGELOG.md](CHANGELOG.md) e as evidências em [QA.md](QA.md).

Validação local concluída com 18 testes, integração em PostgreSQL 16.16 e verificação no navegador. Antes da publicação, o domínio respondeu com a versão 1.1.0 e o ensaio de restauração passou em uma base separada. Confira o estado atual no Portainer antes de publicar. O vínculo antigo por nome requer convite. O resumo do discipulado não recupera um perfil em outro dispositivo.

**Publicada em 12/12/2026.** A stack `mana-app` usa `refs/tags/portainer/v1.2.0` (commit `4717269`) e o domínio responde com a versão 1.2.0. As evidências e o que falta conferir estão em [QA.md](QA.md). O roteiro abaixo fica como referência da publicação.

**Publicada em 12/12/2026: 1.3.0**, da branch `release/v1.3.0` com a tag `portainer/v1.3.0` (commit `235e907`), com login por e-mail e senha no painel. As evidências estão em [QA.md](QA.md). Para o primeiro acesso, abra `/admin/`, escolha “Primeiro acesso ou esqueci a senha” e use a chave de administração uma vez para criar a conta.

**Publicada em 12/12/2026: 1.3.1**, da branch `release/v1.3.1` com a tag `portainer/v1.3.1` (commit `9919d98`), com a cópia diária no Google Drive. O programa foi instalado na conta Google do administrador em 12/12/2026. A primeira cópia foi salva e há um acionador diário para `copiarMana`. O uso e a recuperação estão em [DATABASE.md](DATABASE.md), e as pendências, em [QA.md](QA.md).

**Publicada em 12/12/2026: 1.3.2**, da branch `release/v1.3.2` com a tag `portainer/v1.3.2` (commit `80daf06`), com o botão de configurações visível no celular. As evidências estão em [QA.md](QA.md).

**Publicada em 12/12/2026: 1.4.0**, da branch `release/v1.4.0` com a tag `portainer/v1.4.0` (commit `3b86246`), com a lição modelo “Um começo cheio de vida”. Depois do teste no iPhone, o modelo aprovado segue para as outras lições, conforme o [ROADMAP.md](ROADMAP.md).

## Implantação pelo Codex no Portainer

> Prepare e publique o Maná Bíblico v1.2.0 na stack `mana-app` do [Portainer](https://ponteiner.ifbsistemas.cloud/). Use o repositório `SaruAkaza/app-da-igreja`, referência `refs/tags/portainer/v1.2.0` e arquivo `docker-compose.yml`. A branch padrão `master` é de outro aplicativo. Leia ARCHITECTURE.md, DATABASE.md e QA.md nessa tag.
>
> Antes de alterar a stack, registre a referência e a imagem atuais para retorno. Confirme que o banco é o PostgreSQL 16 dedicado do Maná e identifique o volume real montado em `/var/lib/postgresql/data`. Confira o backup externo e teste a restauração em base isolada. Valide `POSTGRES_PASSWORD` com a senha efetiva do banco e confira `ADMIN_TOKEN` no ambiente, mantendo os valores fora do chat e dos logs. Se o banco, o volume, o backup ou as credenciais não puderem ser confirmados, pare antes de publicar e informe a pendência.
>
> Valide o Compose, preserve o volume e a porta `8080:80` e reconstrua a aplicação. Confira os dois serviços. Em [saúde da API](https://mana.ifbsistemas.cloud/api/health), confirme HTTP 200, `ok: true` e versão `1.2.0`. Sem sessão, `/api/admin/summary` deve responder 401. Verifique os arquivos JS e CSS com `?v=1.2.0`, o Devocional e as Conquistas. Se a atualização falhar, siga o retorno descrito em ARCHITECTURE.md. Entregue um resumo da versão anterior e da atual, dos testes, do backup e das pendências, sem dados pessoais.

## Próximo chat

> Maná Bíblico v1.2.1. Leia AGENTS.md e confira o estado do Git. Confirme qual versão a stack mana-app executa, registre o resultado da validação em produção e siga QA.md. Verifique o cache do Devocional e das Conquistas em computador e celular. Confira o backup externo e valide a restauração em ambiente isolado. Registre evidências e pendências antes de propor outra entrega.

Um modelo mais leve atende à conferência das evidências. Para uma mudança complexa de migração ou recuperação, prefira o modelo avançado disponível.
