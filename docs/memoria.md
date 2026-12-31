# Memória de entrega

## #1 · Fundação · Codex e dev1
Decisão inicial com revisão do dev2. Angular standalone e Functions TypeScript mantêm um único projeto Vercel. A conexão HTTP Neon evita pools persistentes. Dois projetos separados evitam cópia de dados reais para testes. O marcador de ambiente detecta URL invertida. Acesso técnico sem privilégio de negócio. Build e testes locais passaram. Aguardando homologação e aprovação antes de produção.

## Refinamento
Cada linha liga a issue à posição correspondente nos arrays de [critérios](backlog.json) e [design técnico](design.json). O PO e arquiteto aprovaram os protótipos estáticos e os dois devs revisaram a arquitetura. Nome provisório. [Decisões de interface](prototypes/README.md).
- [#2 Configurar empresa, fuso e expediente semanal](https://github.com/eduardochiamulera/saas-agendamento/issues/2) · [telas](prototypes/1.svg) · pendente
- [#3 Cadastrar colaboradores e disponibilidade semanal](https://github.com/eduardochiamulera/saas-agendamento/issues/3) · [telas](prototypes/2.svg) · pendente
- [#4 Definir duração, preço e equipe de cada serviço](https://github.com/eduardochiamulera/saas-agendamento/issues/4) · [telas](prototypes/3.svg) · pendente
- [#5 Cadastrar e editar clientes com validação por conta](https://github.com/eduardochiamulera/saas-agendamento/issues/5) · [telas](prototypes/4.svg) · pendente
- [#6 Gerenciar grupos, usuários e permissões por conta](https://github.com/eduardochiamulera/saas-agendamento/issues/6) · [telas](prototypes/5.svg) · pendente
- [#7 Ativar o primeiro administrador, entrar e recuperar senha sem e-mail](https://github.com/eduardochiamulera/saas-agendamento/issues/7) · [telas](prototypes/6.svg) · dev1 · PR em revisão · depende de #6
- [#8 Consultar agenda por mês, semana, dia e colaborador](https://github.com/eduardochiamulera/saas-agendamento/issues/8) · [telas](prototypes/7.svg) · pendente
- [#9 Bloquear períodos de um colaborador ou da empresa](https://github.com/eduardochiamulera/saas-agendamento/issues/9) · [telas](prototypes/8.svg) · pendente
- [#10 Agendar vários serviços com um ou mais colaboradores](https://github.com/eduardochiamulera/saas-agendamento/issues/10) · [telas](prototypes/9.svg) · dev1 · PR em revisão
- [#11 Mostrar total de agendamentos por status no dashboard](https://github.com/eduardochiamulera/saas-agendamento/issues/11) · [telas](prototypes/10.svg) · pendente

### Verificação da #1
Marcadores confirmados por SQL nos dois projetos. Corrigido erro de carregamento da função no preview com ESM explícito, Node 24 e região gru1.

### #7 · dev1 · [branch](https://github.com/eduardochiamulera/saas-agendamento/tree/task/7)
Aplicar db/auth.sql após db/access.sql da #6. A conexão privada das rotinas de autenticação precisa ser proprietária das tabelas de acesso, enquanto APIs de negócio assumem agenda_app. Em conflitos de integração manter server/session.ts desta entrega e seus adaptadores para empresa, colaboradores e serviços. Combinar rotas Angular e scripts de verificação das branches.

Acesso em #/entrar. POST /api/auth concentra create, login, issue, reset e logout para limitar Functions. GET retorna o estado da sessão. Argon2id v1 com 19 MiB, 2 passes e paralelismo 1 no Node 24. Cookies opacos de oito horas. Identificadores, códigos de recuperação e chaves dos limites ficam em hash. Três reservas de uso único na ativação e emissão de código de 15 minutos pelo ADM após reautenticação. Confirmar identidade por canal privado. Criação de usuário pendente usa a mesma redefinição. Controle de tentativas em PostgreSQL por IP, conta e identidade em janelas de 15 minutos.

Build, tipos, testes Angular e de segurança locais aprovados. tests/auth-db.test.ts executado com @electric-sql/pglite 0.6.4 e migração da #6. Após integração instalar PGlite em ambiente de teste e rodar npx vitest run tests/auth-db.test.ts. Cobertura de criação duplicada, conta incorreta, expiração, reuso e revogação. Pendentes disputa em duas conexões, validação dos limites e latência no preview, revisão dev/arquitetura e QA independente em PC e celular. Não liberar antes desses aceites.
Após revisão, a redefinição só ativa usuários pendentes sem hash anterior e o adaptador de Clientes usa a sessão verificada.

### #7 · Correção do 503 em preview
No deploy kutwo48to o banco identificado como preview não tinha accounts, auth_limits nem agenda_app. Aplicadas as migrações 006-access (PR #16 bb4473c) e 007-auth em agenda-preview, com verificação do marcador qa_environment, bloqueio de transação e registro único em preview_migrations. Produção não foi alterada.

Para repetir no preview integrado, gerar SQL com `node scripts/preview-auth.mjs` e executar via conexão administrativa privada de preview com psql e ON_ERROR_STOP=1. Na branch isolada passar como primeiro argumento o arquivo db/access.sql da revisão bb4473c. O gerador exige scripts transacionais confiáveis do projeto. Não reutilizar nomes de migrações modificadas. Teste local no PGlite confirmou rejeição do marcador de produção e duas execuções em preview sem duplicação. Solicitar novo aceite do QA após deploy.

### #10 · dev1 · [branch](https://github.com/eduardochiamulera/saas-agendamento/tree/task/10)
Aplicar db/010-appointments.sql após #9. A rota #/agendar recebe date e employeeId. O modal mostra sequência, término e subtotal, com até 50 etapas por envio para limitar trabalho por requisição. A API recalcula dados e valida escalas, equipe, bloqueios e períodos ocupados. POST exige escrita de Agenda e leitura de Clientes e Serviços. GET sem leitura de Agenda omite visitas. PATCH exige também leitura de Agenda para alterar uma visita por versão.
O lock da conta em READ COMMITTED precede verificação e gravação, como em #9. Exclusão GiST parcial impede dupla ocupação. Histórico e cancelamento ficam na mesma transação. Repetir a chave do mesmo autor com os mesmos dados não duplica a visita. O modal preserva escolhas após falha.
Testes unitários e tests/booking-db.test.ts com PGlite 0.6.4 e btree_gist sobre migrações #2 a #9. Cobrem recusa de colaborador externo, rollback na etapa final, repetição, conflito, cancelamento e liberação. Em preview descartável usar tests/booking-race.mjs com PREVIEW_URL, PREVIEW_COOKIE secreto e TEST_APPOINTMENT JSON válido para horário livre e requestId inédito. Comparar com tests/block-race.mjs em outra vaga. Restam corridas reais, revisão de dev e arquitetura e aceite independente PC/celular.

Sessão integrada na base 1004501 com acesso por #/entrar. Os testes de integração usam migrações das dependências. Renovar revisão e QA para o novo SHA.
