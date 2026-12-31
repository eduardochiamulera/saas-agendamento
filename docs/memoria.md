# Memória de entrega

## #1 · Fundação · Codex e dev1
Decisão inicial com revisão do dev2. Angular standalone e Functions TypeScript mantêm um único projeto Vercel. A conexão HTTP Neon evita pools persistentes. Dois projetos separados evitam cópia de dados reais para testes. O marcador de ambiente detecta URL invertida. Acesso técnico sem privilégio de negócio. Build e testes locais passaram. Aguardando homologação e aprovação antes de produção.

## Refinamento
Cada linha liga a issue à posição correspondente nos arrays de [critérios](backlog.json) e [design técnico](design.json). O PO e arquiteto aprovaram os protótipos estáticos e os dois devs revisaram a arquitetura. Nome provisório. [Decisões de interface](prototypes/README.md).
- [#2 Configurar empresa, fuso e expediente semanal](https://github.com/eduardochiamulera/saas-agendamento/issues/2) · [telas](prototypes/1.svg) · pendente
- [#3 Cadastrar colaboradores e disponibilidade semanal](https://github.com/eduardochiamulera/saas-agendamento/issues/3) · [telas](prototypes/2.svg) · Dev 2 · [PR 14](https://github.com/eduardochiamulera/saas-agendamento/pull/14) em revisão
- [#4 Definir duração, preço e equipe de cada serviço](https://github.com/eduardochiamulera/saas-agendamento/issues/4) · [telas](prototypes/3.svg) · pendente
- [#5 Cadastrar e editar clientes com validação por conta](https://github.com/eduardochiamulera/saas-agendamento/issues/5) · [telas](prototypes/4.svg) · pendente
- [#6 Gerenciar grupos, usuários e permissões por conta](https://github.com/eduardochiamulera/saas-agendamento/issues/6) · [telas](prototypes/5.svg) · dev1 · PR em revisão · integração #7 pendente
- [#7 Ativar o primeiro administrador, entrar e recuperar senha sem e-mail](https://github.com/eduardochiamulera/saas-agendamento/issues/7) · [telas](prototypes/6.svg) · dev1 · PR em revisão · depende de #6
- [#8 Consultar agenda por mês, semana, dia e colaborador](https://github.com/eduardochiamulera/saas-agendamento/issues/8) · [telas](prototypes/7.svg) · pendente
- [#9 Bloquear períodos de um colaborador ou da empresa](https://github.com/eduardochiamulera/saas-agendamento/issues/9) · [telas](prototypes/8.svg) · pendente
- [#10 Agendar vários serviços com um ou mais colaboradores](https://github.com/eduardochiamulera/saas-agendamento/issues/10) · [telas](prototypes/9.svg) · pendente
- [#11 Mostrar total de agendamentos por status no dashboard](https://github.com/eduardochiamulera/saas-agendamento/issues/11) · [telas](prototypes/10.svg) · pendente

### Verificação da #1
Marcadores confirmados por SQL nos dois projetos. Corrigido erro de carregamento da função no preview com ESM explícito, Node 24 e região gru1.

### #3 · Dev 2 · task/3
[Decisões e dependências](colaboradores.md) · [alterações](https://github.com/eduardochiamulera/saas-agendamento/compare/main...task/3).
Build, check, sete testes de escala, dois testes Angular e SQL em PGlite aprovados localmente. Autenticação fechada até #7. Pendente revisão, integração com #2 e #6, execução concorrente em duas sessões Neon e QA independente.

### #3 · Migração de preview
Dev 2 aplicou a migração no Neon de preview com marcador de ambiente, trava de transação e registro em preview_migrations. RLS e acesso de leitura da role agenda_app verificados. Testes SQL locais em PGlite passaram após duas aplicações consecutivas. Aguardar integração da sessão de #7 via main, nova revisão e QA.
