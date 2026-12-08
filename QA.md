# Verificação da versão 1.1

Verificado em 25/10/2026 com Chromium, Wrangler 4.152.0 e um D1 local real:

- Nove lições e 36 exercícios completos em viewport móvel: 450 XP, desbloqueio da trilha, cinco conquistas esperadas.
- Falha, correção e revisão de questões; preferências e progresso após recarregar; datas consecutivas e dia perdido; armazenamento do navegador indisponível.
- Feedback preenchido ao fim de um quiz real, falha de rede com preservação do comentário, nova tentativa e gravação central em D1.
- Reenvio do mesmo quiz não duplica registro; validação de pontuação, limites de texto, origem e campo antispam.
- Rotas de leitura retornam 401 sem sessão administrativa; login, cookie HttpOnly e SameSite Strict, filtros, logout e cursor inválido.
- Comentário contendo HTML executável permanece texto; gráficos funcionam sob a Content Security Policy; CSV neutraliza fórmulas.
- Build dry-run oficial do Worker e três testes de contrato passam.

A publicação na conta pessoal depende da autenticação Cloudflare no computador do proprietário. Os registros usados em testes ficam somente no D1 local, fora do pacote de publicação. O login e a consulta ao resumo serão verificados automaticamente pelo script após publicar, sem inserir avaliações fictícias no banco remoto.
