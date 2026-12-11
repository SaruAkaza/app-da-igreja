# Maná — referência de produto

Skill instalada localmente: web-ui-reverse-engineer, ElVaddy-lab/frontend-codex-skills, commit 873a3778538427ae5ea39acd5d8c3303528559d2 (MIT).

Modo: análise de produto para implementação original. Evidência: documentação pública, sem acesso à sessão autenticada ou ao código do Duolingo. Não houve extração de assets ou APIs.

## Evidências e implicações
- Trilha linear de lições: descrita em https://blog.duolingo.com/new-duolingo-home-screen-design/ ; documentada, alta confiança. Implicação: oferecer um próximo passo claro e revisão das lições anteriores.
- Sequência diária: definida em https://www.duolingo.com/help/what-is-a-streak ; documentada, alta confiança. Implicação: contar dias locais consecutivos após uma atividade concluída.
- Lições breves e retorno imediato: https://blog.duolingo.com/duolingo-101-how-to-learn-a-language/ ; documentado, alta confiança. Implicação: leitura breve seguida de quatro exercícios e explicações.
- XP, prática e conquistas: https://blog.duolingo.com/ways-to-practice-in-duolingo/ e https://blog.duolingo.com/achievement-badges/ ; documentados, alta confiança.
- Layout, cores, código, estado autenticado, acessibilidade e comportamento móvel atuais do Duolingo: não observados, desconhecidos. Não são tratados como requisitos de reconstrução fiel.

## Handoff
Entrega solicitada: aplicativo bíblico original inspirado nas mecânicas de aprendizagem. Pronto para implementação. Escolhas do Maná: identidade lilás/creme, ovelha leitora em SVG original, navegação lateral, biblioteca e progresso local; três unidades com nove lições. Conteúdo original em forma de resumo e paráfrase com referências bíblicas, sem assumir denominação. Sem login de alunos, ranking fictício, backend de sincronização ou cobrança. Prioridades de validação: sequência da trilha, correção e repetição de respostas, XP real, persistência, data local, diálogos e layout móvel.

## Roadmap (Fase 2)
- **Lições e devocionais por capítulo da Bíblia:** acesso direto a qualquer livro e capítulo (com suporte a traduções/versões), combinando leitura breve, reflexão/anotação e quiz opcional de fixação.
- **Discipulado (Líder + Colaborador):** vínculo para que um líder acompanhe o progresso, registros do devocional e respostas dos capítulos.
- **Conquistas dinâmicas:** marcos por hábito/desempenho (streak, XP, precisão), medalha por livro concluído e conquista prime ao completar devocionais em todos os livros.
- **Infraestrutura no Portainer:** API e banco de dados (PostgreSQL) para sincronização de progresso, feedback e painel `/admin/`.
