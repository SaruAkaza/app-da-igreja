# Verificação do Maná

## Versão 1.4.0 · resultado local de 12/12/2026

- `npm test` passou nos 28 casos. Os novos cobrem acerto, erro e resposta incompleta em cada tipo de pergunta, além do desenho de todas as perguntas publicadas.
- Em 375 px, a lição modelo foi concluída com erros propositais. Os pares certos foram mantidos na nova tentativa, os erros foram para a revisão, e 3 acertos de primeira em 5 renderam 40 XP.
- A avaliação com 5 perguntas foi gravada no PostgreSQL temporário. O tema escuro distinguiu resposta escolhida, certa e errada.
- No domínio, `/api/health` respondeu 200 com versão `1.4.0`, as rotas protegidas responderam 401 e os cinco arquivos conferidos são idênticos aos da tag. A lição abriu com 5 perguntas, e a avaliação, o líder e o aluno existentes foram preservados.
- Pendente: testar no iPhone e pedir a revisão do conteúdo bíblico a alguém da igreja.

## Versão 1.3.2 · resultado local de 12/12/2026

- O defeito foi relatado em um iPhone e reproduzido no domínio em largura de 375 px.
- `npm test` passou nos 26 casos. Eles não cobrem a visibilidade do botão, conferida no navegador.
- Em 375 px, o botão abriu as configurações e o tema escuro foi salvo e mantido após recarregar. Em 320 px não houve rolagem lateral. Em 1280 px o botão também apareceu.
- No domínio, `/api/health` respondeu 200 com versão `1.3.2`, as rotas protegidas responderam 401 e os quatro arquivos conferidos são idênticos aos da tag.
- Pendente: repetir no iPhone.

## Versão 1.3.1 · resultado local de 12/12/2026

- `npm test` passou nos 26 casos. Os novos cobrem chave errada, arquivo alterado, acesso sem autorização e o programa do Drive com serviços do Google simulados: agendamento único, limite de 30 cópias, preservação de outros arquivos e falha do servidor.
- `npm run test:postgres` passou em PostgreSQL 16.16 temporário, com recuperação em um esquema vazio e recusa de um banco em uso.
- Ensaio completo com dados fictícios: a cópia baixada de `/api/backup` foi recuperada em outro banco por `server/restore-backup.mjs`, e as quatro tabelas ficaram idênticas.
- No navegador local, os dois botões funcionaram, inclusive a alternativa para quando o navegador impede a cópia do texto.
- No domínio, `/api/health` respondeu 200 com versão `1.3.1`. As rotas da cópia e o resumo responderam 401 sem autorização, os cinco arquivos conferidos são idênticos aos da tag e os dois contêineres ficaram saudáveis.
- Na conta Google do administrador, `instalar` terminou sem erro, o arquivo `.backup` apareceu no Drive e ficou um único acionador diário.
- Em um iPhone real, o administrador concluiu uma lição no domínio e enviou a avaliação, que foi gravada com a versão `1.3.1` e retornada pela API do painel.
- Pendente: conferir no dia seguinte a primeira execução agendada, abrir uma cópia vinda do Drive com a chave e, em celular, conferir Devocional, Conquistas e tema.

## Versão 1.3.0 · resultado local de 12/12/2026

- `npm test` passou nos 23 casos. Os novos cobrem criação do acesso pela chave, login, senha fraca, cookie alterado, sessão vencida, redefinição que encerra sessões e bloqueio por conta com endereços diferentes.
- `npm run test:postgres` passou em PostgreSQL 16.16 temporário, com a estrutura preparada duas vezes.
- No navegador local, a chave errada e a senha errada foram recusadas com mensagem própria. O primeiro acesso abriu o painel, a saída encerrou a sessão e o login por e-mail e senha continuou válido após recarregar.
- No domínio, `/api/health` respondeu 200 com versão `1.3.0`, o resumo sem sessão respondeu 401, o login de conta inexistente foi recusado e os arquivos servidos são idênticos aos da tag.
- O primeiro acesso foi criado no domínio e o painel abriu com e-mail e senha.
- Pendente: conferir em celular e guardar um backup fora do servidor.

# Verificação da versão 1.2.0

## Resultado local de 11/12/2026

- `npm test` passou nos 18 casos. A suíte cobre a saúde com banco ausente ou indisponível e a correspondência entre versão da API e arquivos do site e do painel.
- `npm run test:postgres` passou em PostgreSQL 16.16 temporário. O teste cria um esquema isolado, prepara a estrutura duas vezes e verifica as 12 avaliações, reenvios, resumo, criação de líder, renovação do convite e suspensão. Use `MANA_TEST_DATABASE_URL` com uma base de teste onde o usuário possa criar esquemas.
- No navegador local, Conquistas exibiu 12 lições. Em Devocional, a digitação de “salmos” manteve o foco, a conclusão do Salmo 23 concedeu 15 XP e o capítulo permaneceu concluído depois de recarregar.

## Preparação do Portainer em 11/12/2026

- A stack estava na referência `refs/heads/main` no commit `eda8210`. O domínio respondeu com 200 e versão 1.1.0 em `/api/health` e 401 em `/api/admin/summary` sem sessão. A imagem foi preservada no servidor como `mana-app-mana:rollback-1.1.0-eda8210`.
- O PostgreSQL 16.16 dedicado usava o volume `mana-app_mana_pgdata`. O backup foi restaurado em uma base separada. As três tabelas e a visão de relatórios estavam vazias na origem e na restauração. A comparação do SQL mostrou somente uma diferença de parênteses em uma restrição de pontuação. A cópia no próprio volume não protege contra perda do servidor.
- No computador de desenvolvimento, o esquema recriado pelo código do commit `eda8210` passou pela atualização duas vezes. A estrutura resultante incluiu a tabela `leaders` e as colunas `invite_hash`, `secret_hash` e `leader_id`. O teste de integração passou novamente.

## Publicação no domínio em 12/12/2026

- Antes de publicar, as tabelas `quiz_feedback`, `discipleship_progress` e `request_limits` estavam vazias. O arquivo de backup de 11/12 foi localizado no volume do banco. Não há cópia externa confirmada.
- A stack passou para `refs/tags/portainer/v1.2.0`, com as variáveis exigidas preenchidas. `mana-db` e `mana-app` ficaram saudáveis, o volume `mana-app_mana_pgdata` foi preservado e a imagem `mana-app-mana:rollback-1.1.0-eda8210` continua no servidor.
- `/api/health` respondeu HTTP 200 com `ok: true` e versão `1.2.0`. Sem sessão, `/api/admin/summary` respondeu 401.
- A página inicial e o painel solicitam JS e CSS com `?v=1.2.0`. Os seis arquivos servidos são idênticos aos da tag.
- No navegador, em largura estreita, Conquistas exibiu 12 lições e a busca por “salmos” no Devocional manteve o foco e filtrou o livro.
- Pendente: entrar no painel com a chave nova, conferir filtros e CSV, testar em celular real e em um navegador que já tinha visitado a versão 1.1.0, e guardar um backup fora do servidor.

## Conferência no domínio após a publicação

1. Compare `/api/health` com a versão do pacote. Aguarde HTTP 200 com `ok` verdadeiro. Sem sessão, `/api/admin/summary` deve responder 401.
2. Abra a página inicial e o painel em uma sessão nova e outra que já tenha visitado o site. Confira a versão nas URLs dos arquivos JS e CSS. Abra Devocional e Conquistas nas duas sessões.
3. Verifique em celular e computador a busca por livro, a leitura, o retorno à jornada, o tema e a preservação do progresso anterior.
4. Com acesso administrativo autorizado, confira o filtro das 12 lições, revisão e exportação CSV. Use uma base de teste para enviar avaliações fictícias e testar convites.
5. Registre a versão publicada e o resultado do ensaio de restauração. Os testes locais não confirmam esses dois itens.

## Histórico da versão 1.1

Verificado em 25/10/2026 com Chromium, Wrangler 4.152.0 e um D1 local real:

- Nove lições e 36 exercícios completos em viewport móvel: 450 XP, desbloqueio da trilha, cinco conquistas esperadas.
- Falha, correção e revisão de questões; preferências e progresso após recarregar; datas consecutivas e dia perdido; armazenamento do navegador indisponível.
- Feedback preenchido ao fim de um quiz real, falha de rede com preservação do comentário, nova tentativa e gravação central em D1.
- Reenvio do mesmo quiz não duplica registro; validação de pontuação, limites de texto, origem e campo antispam.
- Rotas de leitura retornam 401 sem sessão administrativa; login, cookie HttpOnly e SameSite Strict, filtros, logout e cursor inválido.
- Comentário contendo HTML executável permanece texto; gráficos funcionam sob a Content Security Policy; CSV neutraliza fórmulas.
- Build dry-run oficial do Worker e três testes de contrato passam.

A publicação na conta pessoal depende da autenticação Cloudflare no computador do proprietário. Os registros usados em testes ficam somente no D1 local, fora do pacote de publicação. O login e a consulta ao resumo serão verificados automaticamente pelo script após publicar, sem inserir avaliações fictícias no banco remoto.
