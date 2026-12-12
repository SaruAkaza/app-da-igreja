# Histórico do Maná Bíblico

## 1.4.0 · em preparação

- “Um começo cheio de vida” vira a lição modelo: leitura mais completa, 5 perguntas com dificuldade crescente e o quadro “Um olhar a mais” no final.
- As lições ganham três tipos de pergunta: completar a frase, verdadeiro ou falso e ligar os pares. Ao errar os pares, os certos continuam ligados.
- O servidor aceita avaliações de lições com 4 ou 5 perguntas. O banco não muda, e o progresso salvo no navegador é preservado.
- No tema escuro, a resposta escolhida, a certa e a errada voltam a ter cores diferentes.

## 1.3.2 · 12/12/2026

- As configurações podem ser abertas no celular. O botão ficava escondido em telas de até 600 px, o que impedia trocar nome, meta e aparência e digitar o convite do líder.
- O botão do topo passa a usar um ícone de ajustes em todas as telas. O progresso salvo no navegador não muda.

## 1.3.1 · 12/12/2026

- O painel ganha a seção “Cópia de segurança”. Ela entrega o programa que o administrador cola no Google Apps Script para guardar uma cópia diária no Google Drive e permite baixar uma cópia na hora.
- A cópia sai cifrada com a chave `ADMIN_TOKEN`. O programa do Drive recebe apenas um código que baixa o arquivo cifrado e mantém as 30 cópias mais recentes.
- `server/restore-backup.mjs` confere uma cópia ou recupera os dados em um banco vazio.
- O banco não muda.

## 1.3.0 · 12/12/2026

- O painel abre com e-mail e senha. A sessão dura 8 horas, ou 30 dias com “Manter conectado”.
- A chave `ADMIN_TOKEN` deixa de abrir o painel. Ela cria o primeiro acesso e redefine uma senha esquecida, o que encerra as sessões anteriores daquela conta.
- O servidor guarda somente o hash scrypt da senha, limita tentativas por endereço e por conta e não informa se um e-mail existe.
- O banco ganha a tabela `admin_accounts`. A mudança é aditiva.

## 1.2.0 · 11/12/2026

- Consolidamos o servidor Node.js, o PostgreSQL 16 dedicado, o devocional por capítulo, o tema escuro e as conquistas dinâmicas.
- O administrador pode gerar e renovar convites, suspender líderes e filtrar o progresso. A renovação preserva alunos já vinculados pelo navegador.
- A busca de livros mantém o foco. O painel usa os títulos do catálogo nas 12 lições, inclusive nos filtros e no CSV.
- As páginas solicitam JavaScript e CSS por versão. A verificação de saúde sinaliza falhas de banco ou configuração com HTTP 503.
- O Compose exige segredos externos. Antes de atualizar um volume existente, confira [DATABASE.md](DATABASE.md).

## 1.1.0 · Referência anterior

A versão declarada permaneceu em 1.1.0 durante a expansão da trilha, a transição do Nginx para Node e os primeiros registros de discipulado por nome. A base desta consolidação é o commit `eda8210`.
