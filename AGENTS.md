# Maná Bíblico

Trabalhe em português brasileiro. Explique decisões técnicas em linguagem acessível a quem está aprendendo engenharia de prompt. Use as skills do Matt Pocock pertinentes à entrega, quando disponíveis.

- Ao retomar em outro chat, leia [HANDOFF.md](HANDOFF.md), confira a branch e examine o diff local. Preserve o trabalho de outros agentes.
- Organize uma entrega por versão. A base do Maná é `main` em `SaruAkaza/app-da-igreja`. A branch `master` contém o Comunhão, outro projeto.
- Para alterar API, dados ou implantação, consulte [ARCHITECTURE.md](ARCHITECTURE.md) e [DATABASE.md](DATABASE.md). A stack usa Node.js e PostgreSQL. O Worker D1 é legado.
- Para mudanças no aluno, preserve o progresso existente em `mana-progress-v1`. Reflexões são privadas. Consulte [GLOSSARY.md](GLOSSARY.md) para distinguir acompanhamento e sincronização.
- Antes de fechar a entrega, execute as verificações aplicáveis de [QA.md](QA.md). Registre o que foi testado localmente, o que chegou ao GitHub e o que foi conferido no domínio.
- Para uma nova versão, rode `npm version X.Y.Z --no-git-tag-version`, revise o diff gerado e atualize [CHANGELOG.md](CHANGELOG.md) e o handoff. Mantenha segredos, backups e dados reais fora do Git.
