# Operação do Maná

O endereço público é [mana.ifbsistemas.cloud](https://mana.ifbsistemas.cloud/). No [Portainer](https://ponteiner.ifbsistemas.cloud/), a stack `mana-app` usa o Compose do projeto. O serviço `mana` expõe a aplicação em `8080:80`. O serviço `db` fica na rede interna da stack. Confira também [o diagrama](Mana-Biblico.mmd).

O Node serve `dist/`, o painel e as rotas `/api/`. O proxy precisa encaminhar o domínio inteiro para o mesmo serviço, preservar o host original e informar o protocolo HTTPS. O painel usa sessão em cookie HttpOnly, aberta com e-mail e senha. A chave de administração pertence ao ambiente do servidor. Ela assina as sessões, cria o primeiro acesso e redefine senhas, por isso trocá-la encerra todas as sessões sem apagar as contas. Ela também protege as cópias de segurança. Antes de trocá-la, leia [a seção sobre a cópia diária](DATABASE.md#cópia-diária-no-google-drive).

## Publicar no Portainer

1. Confira a versão em uso, a origem da stack, o nome efetivo do volume e a cópia de segurança. Valide os segredos conforme [DATABASE.md](DATABASE.md).
2. Para a versão 1.2.0, selecione `refs/tags/portainer/v1.2.0` e o arquivo `docker-compose.yml`. Essa referência acrescenta [`pull_policy: build`](https://docs.docker.com/reference/compose-file/services/#pull_policy) ao serviço `mana` para reconstruir a imagem mesmo quando já existe uma imagem local. Em Docker Compose local, valide com `docker compose config --quiet`. Preserve o volume do PostgreSQL.
3. Confira os serviços `mana-db` e `mana-app`. Acesse [a saúde da API](https://mana.ifbsistemas.cloud/api/health) e compare o campo `version` com a entrega.
4. Siga [QA.md](QA.md). O HTML deve ser revalidado e a CDN deve distinguir consultas com `?v=`. Se a página antiga persistir, invalide as páginas afetadas e confira novamente as URLs carregadas.
5. Registre a versão efetiva e o resultado no handoff. Uma tag no GitHub identifica o código. A verificação no domínio confirma a publicação.

## Retorno em caso de falha

Se a saúde, o acesso administrativo ou a jornada falharem, restaure a referência e a imagem anteriores com as configurações correspondentes. Preserve o volume. As alterações de esquema desta versão são aditivas. Antes de voltar a um servidor anterior aos convites, restrinja a sincronização antiga por nome para proteger os vínculos novos. Restaure dados somente após testar a cópia em uma base separada.
