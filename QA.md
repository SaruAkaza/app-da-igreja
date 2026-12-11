# Verificação da versão 1.2.0

## Resultado local de 11/12/2026

- `npm test` passou nos 18 casos. A suíte cobre a saúde com banco ausente ou indisponível e a correspondência entre versão da API e arquivos do site e do painel.
- `npm run test:postgres` passou em PostgreSQL 16.16 temporário. O teste cria um esquema isolado, prepara a estrutura duas vezes e verifica as 12 avaliações, reenvios, resumo, criação de líder, renovação do convite e suspensão. Use `MANA_TEST_DATABASE_URL` com uma base de teste onde o usuário possa criar esquemas.
- No navegador local, Conquistas exibiu 12 lições. Em Devocional, a digitação de “salmos” manteve o foco, a conclusão do Salmo 23 concedeu 15 XP e o capítulo permaneceu concluído depois de recarregar.

## Preparação do Portainer em 11/12/2026

- A stack estava na referência `refs/heads/main` no commit `eda8210`. O domínio respondeu com 200 e versão 1.1.0 em `/api/health` e 401 em `/api/admin/summary` sem sessão. A imagem foi preservada no servidor como `mana-app-mana:rollback-1.1.0-eda8210`.
- O PostgreSQL 16.16 dedicado usava o volume `mana-app_mana_pgdata`. O backup foi restaurado em uma base separada. As três tabelas e a visão de relatórios estavam vazias na origem e na restauração. A comparação do SQL mostrou somente uma diferença de parênteses em uma restrição de pontuação. A cópia no próprio volume não protege contra perda do servidor.
- No computador de desenvolvimento, o esquema recriado pelo código do commit `eda8210` passou pela atualização duas vezes. A estrutura resultante incluiu a tabela `leaders` e as colunas `invite_hash`, `secret_hash` e `leader_id`. O teste de integração passou novamente.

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
