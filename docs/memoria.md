# Memória de entrega

## #1 · Fundação · Codex e dev1
Decisão inicial com revisão do dev2. Angular standalone e Functions TypeScript mantêm um único projeto Vercel. A conexão HTTP Neon evita pools persistentes. Dois projetos separados evitam cópia de dados reais para testes. O marcador de ambiente detecta URL invertida. Acesso técnico sem privilégio de negócio. Build e testes locais passaram. Aguardando homologação e aprovação antes de produção.

## Refinamento
Cada linha liga a issue à posição correspondente nos arrays de [critérios](backlog.json) e [design técnico](design.json). O PO e arquiteto aprovaram os protótipos estáticos e os dois devs revisaram a arquitetura. Nome provisório. [Decisões de interface](prototypes/README.md).
- [#2 Configurar empresa, fuso e expediente semanal](https://github.com/eduardochiamulera/saas-agendamento/issues/2) · [telas](prototypes/1.svg) · dev1 · PR em revisão
- [#3 Cadastrar colaboradores e disponibilidade semanal](https://github.com/eduardochiamulera/saas-agendamento/issues/3) · [telas](prototypes/2.svg) · Dev 2 · [PR 14](https://github.com/eduardochiamulera/saas-agendamento/pull/14) em revisão
- [#4 Definir duração, preço e equipe de cada serviço](https://github.com/eduardochiamulera/saas-agendamento/issues/4) · [telas](prototypes/3.svg) · Dev 2 · PR em revisão
- [#5 Cadastrar e editar clientes com validação por conta](https://github.com/eduardochiamulera/saas-agendamento/issues/5) · [telas](prototypes/4.svg) · Dev 2 · PR em revisão
- [#6 Gerenciar grupos, usuários e permissões por conta](https://github.com/eduardochiamulera/saas-agendamento/issues/6) · [telas](prototypes/5.svg) · dev1 · PR em revisão · integração #7 pendente
- [#7 Ativar o primeiro administrador, entrar e recuperar senha sem e-mail](https://github.com/eduardochiamulera/saas-agendamento/issues/7) · [telas](prototypes/6.svg) · dev1 · PR em revisão · depende de #6
- [#8 Consultar agenda por mês, semana, dia e colaborador](https://github.com/eduardochiamulera/saas-agendamento/issues/8) · [telas](prototypes/7.svg) · dev1 · revisão
- [#9 Bloquear períodos de um colaborador ou da empresa](https://github.com/eduardochiamulera/saas-agendamento/issues/9) · [telas](prototypes/8.svg) · dev1 · revisão
- [#10 Agendar vários serviços com um ou mais colaboradores](https://github.com/eduardochiamulera/saas-agendamento/issues/10) · [telas](prototypes/9.svg) · dev1 · [PR 21](https://github.com/eduardochiamulera/saas-agendamento/pull/21) em revisão
- [#11 Mostrar total de agendamentos por status no dashboard](https://github.com/eduardochiamulera/saas-agendamento/issues/11) · [telas](prototypes/10.svg) · dev1 · PR em revisão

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

### #6 · dev1 · [branch](https://github.com/eduardochiamulera/saas-agendamento/tree/task/6)
Aplicar db/access.sql primeiro, como proprietário em banco isolado. A role agenda_app sem BYPASSRLS é ativada em cada transação de negócio. Bootstrap privado cria conta, primeiro usuário e ADM atomicamente. ADM é identificado por atributo de sistema e recebe implicitamente o catálogo inteiro. Mutações bloqueiam a linha de conta antes de consultar concessões e deixam trilha de auditoria. A validação diferida permite substituir associações na mesma transação sem perder o último ADM. Cadastros novos aguardam ativação pela #7. A tela #/acessos separa grupos e usuários em colunas que empilham no celular. A guarda recusa navegação sem ADM.

Testes locais de autorização e revogação, migração e tests/access.sql em PostgreSQL embarcado (PGlite) com duas contas sintéticas e rollback. Para a corrida real executar node tests/admin-race.mjs com TEST_DATABASE_URL de base descartável já migrada. Cria uma conta sintética nessa base. Pendentes provisionamento em preview, disputa entre duas conexões, substituição do adaptador fechado server/session.ts pela #7, revisão dev e arquitetura e aceite independente no PC e celular.

Sessão e grupos integrados na base e5eaeed com acesso por #/entrar. Os testes de integração usam migrações das dependências. Renovar revisão e QA para o novo SHA.

Ordem obrigatória de migração no release. Aplicar primeiro 006-access (db/access.sql deste PR #16), depois 007-auth (db/auth.sql do PR #17). A ordem lógica das migrações independe da base Git. O script de preview usa os dois arquivos e a tabela preview_migrations.

### #2 · dev1 · [branch](https://github.com/eduardochiamulera/saas-agendamento/tree/task/2)
A rota #/empresa usa faixas locais por dia, grade responsiva e campos HH:mm para aceitar 24:00 no término. Os campos só aparecem após autorização da API. O adaptador server/company-access.ts usa a sessão de #7 e exige ADM. Aplicar db/company.sql após accounts(id uuid) de #6 com role de aplicação sem BYPASSRLS. A API vincula app.account_id à transação e bloqueia a conta antes de validar versão e substituir faixas. #3, #9 e #10 devem incluir validações diferidas contra escala, bloqueios e reservas futuras na troca do expediente e do fuso, retornando 23P01.
Build, tipos e testes locais de validação, autorização, isolamento e versão com banco simulado. Pendentes corrida real em duas conexões, QA PC/celular com ADM e sem acesso, revisão dev e arquitetura. Não liberar antes da integração.
Revisão dev2. A transação assume agenda_app e responde 409 após rollback quando o trigger de escala da #3 retorna 23514. Teste simula falha no commit.

Sessão e grupos integrados na base e5eaeed com acesso por #/entrar. Os testes de integração usam migrações das dependências. Renovar revisão e QA para o novo SHA.

### #3 · Dev 2 · task/3
[Decisões e dependências](colaboradores.md) · [alterações](https://github.com/eduardochiamulera/saas-agendamento/compare/main...task/3).
Build, check, sete testes de escala, dois testes Angular e SQL em PGlite aprovados localmente. Autenticação fechada até #7. Pendente revisão, integração com #2 e #6, execução concorrente em duas sessões Neon e QA independente.

### #3 · Migração de preview
Dev 2 aplicou a migração no Neon de preview com marcador de ambiente, trava de transação e registro em preview_migrations. RLS e acesso de leitura da role agenda_app verificados. Testes SQL locais em PGlite passaram após duas aplicações consecutivas. Aguardar integração da sessão de #7 via main, nova revisão e QA.

Rebase da tarefa #3 sobre 1004501 de task/7. Sessão verificada pelo adaptador da #7. Manter aprovação bloqueada até integrar a base e repetir o QA no novo SHA.

Rebase da tarefa #3 de ea24b3d sobre main 75b4778. Preservadas as rotas e verificações integradas. Repetir revisão e QA.

### #4 · Dev 2 · task/4
[Decisões](servicos.md) · [alterações](https://github.com/eduardochiamulera/saas-agendamento/compare/main...task/4).
Build, check, nove casos de domínio, dois testes Angular básicos e SQL em PGlite passaram localmente. Aguardar integração com #3, #6 e #7, teste de concorrência real e QA em preview.

### #4 · Migração de preview
Dev 2 aplicou a migração no Neon de preview com marcador de ambiente, trava de transação e registro em preview_migrations. RLS e acesso de leitura da role agenda_app verificados. Testes SQL locais em PGlite passaram após duas aplicações consecutivas. Aguardar integração da sessão de #7 via main, nova revisão e QA.

Rebase da tarefa #4 sobre 1004501 de task/7. Sessão verificada pelo adaptador da #7. Manter aprovação bloqueada até integrar a base e repetir o QA no novo SHA.

Rebase da tarefa #4 de f52343e sobre main 75b4778. Preservadas as rotas e verificações integradas. Repetir revisão e QA.

Rebase da tarefa #4 de b8fb80b sobre main f516878. Preservadas as rotas e verificações integradas. Repetir revisão e QA.

### #5 · Dev 2 · task/5
[Decisões](clientes.md) · [alterações](https://github.com/eduardochiamulera/saas-agendamento/compare/main...task/5).
Oito testes de domínio, dois testes Angular básicos, build e SQL em PGlite passaram localmente. Aguardar #6, #7 e teste concorrente com sessão real de QA em preview. Negócio deve confirmar política de telefones compartilhados.

### #5 · Migração de preview
Dev 2 aplicou a migração no Neon de preview com marcador de ambiente, trava de transação e registro em preview_migrations. RLS e acesso de leitura da role agenda_app verificados. Testes SQL locais em PGlite passaram após duas aplicações consecutivas. Aguardar integração da sessão de #7 via main, nova revisão e QA.

Rebase da tarefa #5 sobre 1004501 de task/7. Sessão verificada pelo adaptador da #7. Manter aprovação bloqueada até integrar a base e repetir o QA no novo SHA.

Rebase da tarefa #5 de e6d228e sobre main 75b4778. Preservadas as rotas e verificações integradas. Repetir revisão e QA.

Rebase da tarefa #5 de 765e10a sobre main f516878. Preservadas as rotas e verificações integradas. Repetir revisão e QA.

Rebase da tarefa #5 de 5bc9b11 sobre main 1ce76be. Preservadas as rotas e verificações integradas. Repetir revisão e QA.
### #8 · dev1 · [branch](https://github.com/eduardochiamulera/saas-agendamento/tree/task/8)
Aplicar db/008-agenda.sql após #2–#6. Sessão compartilhada idêntica à #7. Combinar rotas e scripts na integração. GET /api/agenda sem período retorna fuso, hoje e equipe para inicialização. Com período usa início inclusivo e fim exclusivo no fuso da empresa e limite de 31 dias. A transação de leitura usa snapshot único e RLS com agenda_app. Sem leitura a API responde 403 mesmo se houver escrita. Os formulários diretos de #9 e #10 devem usar autorização própria. Rotas bloqueios e agendar recebem date e employeeId quando disponíveis.
Na rota #/agenda os dias aparecem em grade ou lista compacta no celular. Um botão por dia leva ao detalhe. A reserva agrupa etapas e só revela nome do cliente com leitura.
Teste tests/agenda-db.test.ts com PGlite 0.6.4 e btree_gist nas migrações das branches dependentes. Dados sintéticos de duas contas, filtro por profissional, bloqueio geral, limite de mês no fuso local e recusa de leitura para escritor. Testes Angular de calendário e validação de janela. Aguardar integração, revisão dev e arquiteto, QA em preview com teclado, PC e celular.

Sessão integrada na base e7f4b56 com acesso por #/entrar. Os testes de integração usam migrações das dependências. Renovar revisão e QA para o novo SHA.
Rebase de #19 sobre e7f4b56 após integrar clientes, serviços e colaboradores. Preservadas as demais rotas e verificações automáticas. Migração 008 já aplicada no preview.

### #9 · dev1 · [branch](https://github.com/eduardochiamulera/saas-agendamento/tree/task/9)
Aplicar db/009-blocks.sql após #8. A API assume agenda_app e trava a conta em READ COMMITTED antes da consulta de conflitos em nova instrução. #10 deve seguir a mesma ordem e testar interseção com bloqueios gerais e individuais. Exclusão auditada. Hora final livre. Em alteração do expediente ou do fuso há validação diferida dos bloqueios futuros.
A rota #/bloqueios recebe date e employeeId de #8 e #3. Exige escrita, lista bloqueios apenas com leitura, confirma escopo geral e remoção. Fechar retorna à agenda após integração.
Build, tipos, testes unitários e tests/blocks-db.test.ts no PostgreSQL embarcado PGlite 0.6.4 com btree_gist. Testados isolamento, pausa, bloqueios adjacentes, colisão global, remoção auditada e escrita sem leitura. Após #10, rodar tests/block-race.mjs apenas em preview descartável com PREVIEW_URL, PREVIEW_COOKIE em segredo, TEST_BLOCK e TEST_APPOINTMENT em JSON para o mesmo horário livre. A corrida cria um registro sintético. Aguardando essa execução, revisão dev e arquitetura, integração da navegação e QA independente em PC e celular.

Rebase sobre c078bcd com rotas e verificações acumuladas. Renovar revisão e QA para este SHA.

#9 · Revisão do [PR 20](https://github.com/eduardochiamulera/saas-agendamento/pull/20) por dev2. Dev1 adicionou acesso pelo colaborador salvo com seleção individual e teste Angular de navegação. A API continua exigindo escrita de Agenda.

### #10 · dev1 · [branch](https://github.com/eduardochiamulera/saas-agendamento/tree/task/10)
Aplicar db/010-appointments.sql após #9. A rota #/agendar recebe date e employeeId. O modal mostra sequência, término e subtotal, com até 50 etapas por envio para limitar trabalho por requisição. A API recalcula dados e valida escalas, equipe, bloqueios e períodos ocupados. POST exige escrita de Agenda e leitura de Clientes e Serviços. GET sem leitura de Agenda omite visitas. PATCH exige também leitura de Agenda para alterar uma visita por versão.
O lock da conta em READ COMMITTED precede verificação e gravação, como em #9. Exclusão GiST parcial impede dupla ocupação. Histórico e cancelamento ficam na mesma transação. Repetir a chave do mesmo autor com os mesmos dados não duplica a visita. O modal preserva escolhas após falha.
Testes unitários e tests/booking-db.test.ts com PGlite 0.6.4 e btree_gist sobre migrações #2 a #9. Cobrem recusa de colaborador externo, rollback na etapa final, repetição, conflito, cancelamento e liberação. Em preview descartável usar tests/booking-race.mjs com PREVIEW_URL, PREVIEW_COOKIE secreto e TEST_APPOINTMENT JSON válido para horário livre e requestId inédito. Comparar com tests/block-race.mjs em outra vaga. Restam corridas reais, revisão de dev e arquitetura e aceite independente PC/celular.

Sessão integrada na base 1004501 com acesso por #/entrar. Os testes de integração usam migrações das dependências. Renovar revisão e QA para o novo SHA.

Integração da #10 com a agenda e os bloqueios da #9. A rota #/agendar já pode ser aberta pela agenda com data e colaborador. Mantidas as verificações anteriores no script check. Repetir o QA e as corridas no preview integrado.

### #11 · dev1 · [branch](https://github.com/eduardochiamulera/saas-agendamento/tree/task/11)
GET /api/dashboard exige leitura de Agenda e usa role agenda_app com escopo por conta. A consulta inclui as duas datas civis, desde meia-noite local inicial até antes de meia-noite do dia posterior ao fim. Consulta appointments pelo índice criado em #8 sem juntar etapas ou bloqueios. Somente agregados, período e fuso são retornados. A rota #/dashboard oferece seleção de datas, retorno ao mês atual e distribuição textual com barras complementares. Erro não é representado por zeros.
Testes de calendário, acesso negado e integração PostgreSQL embarcado via tests/dashboard-db.test.ts com PGlite 0.6.4 e btree_gist após migrações das dependências. Cenários de virada de ano em São Paulo e Manaus, três etapas por visita, bloqueios, duas contas e período vazio. Aguardando integração das rotas, revisão dev e arquitetura e QA independente em PC e celular no preview.

Sessão integrada na base 1004501 com acesso por #/entrar. Os testes de integração usam migrações das dependências. Renovar revisão e QA para o novo SHA.

#11 · Dev1 integrou o [PR 22](https://github.com/eduardochiamulera/saas-agendamento/pull/22) com o #21 (09c6ec3), preservando rotas e testes de bloqueios e reservas. Validar a contagem no preview integrado antes do merge.

### #23 + #26 · dev1 · task/23
A raiz pública agora é encaminhada pelo roteador para #/entrar, sem formulário técnico de QA, menus de módulos ou conteúdo condicional fora do router-outlet. O fallback de rotas desconhecidas também retorna ao login. Isso corrige a entrada pública de #23 e prepara o retorno a #/ sem tela vazia de #26. A proteção global das rotas privadas permanece no escopo posterior de #25.
Testes cobrem a ausência de acesso técnico e links públicos no shell da aplicação e a configuração de redirecionamento da raiz e do fallback. Rodar check, testes e build antes do preview. Aguardar revisão cruzada, arquitetura e QA.

### #32 · dev1 · task/32
Corrigir o título do documento na entrada pública para acompanhar Entrar, Criar conta, Definir nova senha e Sessão ativa. A produção revelou o título legado Horário · Acesso técnico após a integração da #23. Adicionado teste Angular para a troca dinâmica de título. Aguardar revisão cruzada, arquitetura e QA em preview antes de publicar.

### [#25](https://github.com/eduardochiamulera/saas-agendamento/issues/25) · Dev2 · [task/25](https://github.com/eduardochiamulera/saas-agendamento/tree/task/25)

O guard consulta /api/auth antes de ativar as nove rotas privadas e exige o indicador administrativo em Acessos. Rotas planas preservam a descoberta das ações da Agenda. Os componentes tratam expiração durante consultas e alterações, com retorno ao login em 401, aviso de acesso negado em 403 e indisponibilidade em falha de rede ou 5xx. Não há reenvio automático. A API continua responsável por permissões e isolamento. Ao restaurar uma página congelada pelo navegador, recarregar para revalidar a sessão.

Testes locais de navegação, expiração, saída, autorização e falhas de rede com respostas simuladas. A [#28](https://github.com/eduardochiamulera/saas-agendamento/issues/28) registra evidências de QA. Validar a integração com a entrada pública e histórico do [PR #30](https://github.com/eduardochiamulera/saas-agendamento/pull/30), teclado, duas contas e restauração do histórico em preview desktop e celular. O guard distingue os códigos HTTP recebidos. GET /api/auth responde 503 quando a consulta ao banco falha. Tentar novamente reabre somente rotas privadas conhecidas e não repete alterações.

Integração do #30 com o #31. Testes de histórico com sessão válida nos cadastros e retorno ao login após expiração.

#25 · Reteste de QA em da54cf4. O histórico podia redirecionar de volta para a mesma instância de AuthPage, mantendo os atalhos de administrador após a expiração. A guarda agora sinaliza a expiração à tela montada. A tela limpa o estado da conta, os códigos e os atalhos, e ignora respostas de autenticação anteriores. O teste com Location.back() reproduziu a falha antes da correção. Repetir no preview em PC e celular.

### #34–#38 · UI/UX e PO · protótipos de navegação

O PO aprovou a primeira versão das propostas estáticas para menu autenticado e Agenda da empresa (#34, #37), Grupos e Usuários em telas próprias (#35), horários com seletor e digitação HH:mm (#36) e vínculo obrigatório entre usuário e colaborador (#38). O PR [#39](https://github.com/eduardochiamulera/saas-agendamento/pull/39) recebeu revisão de arquitetura; os [protótipos 11–15](prototypes/README.md) corrigem a grade semanal, detalham as telas de Usuários e Grupos, vínculo duplicado e controle de horas em computador e celular. Rascunho só retorna na mesma conta e sessão de usuário; grupo não é atribuído automaticamente. Artefatos são apenas documentação. Validar nova versão com PO e arquitetura; implementação e QA em preview seguem por issue.
