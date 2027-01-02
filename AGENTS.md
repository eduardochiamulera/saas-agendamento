# Operação do SaaS

O PO consulta issues e PRs abertos e docs/memoria.md antes de escolher trabalho. Alinha critérios, dependências, riscos e contrato com o arquiteto. Convoca especialistas quando necessário. O arquiteto valida toda feature com ambos os devs. UI produz protótipo desktop e celular, validado por PO e arquitetura antes de implementar.

Uma issue, um responsável, um PR. O PO reserva a issue criando a referência remota task/<número> a partir de main pela API createRef do GitHub. Se já existe, parar e consultar o responsável. Registrar na issue o agente e o SHA inicial. Não reutilizar uma reserva de outro dev. A primeira tarefa usa task/infra. Nunca implementar duas issues no mesmo PR.

Toda issue nova deve conter as seções **Contexto**, **System behavior** e **Critérios de Aceite**. Cada critério deve começar com um título descritivo no formato **AC 1 — Título do comportamento:**, seguido de três linhas separadas **Given** ..., **When** ..., **Then** ... que descrevam o cenário, a ação e o resultado verificável. Para mudanças de tela, o UI deve criar e vincular na issue protótipos de computador e celular antes da implementação, incluindo estados de erro e navegação relevantes. O PO valida os critérios e os protótipos com o UI e a arquitetura.

Antes do PR atualizar docs/memoria.md com número, responsável, decisões, riscos, testes, pendências e links. Versionar decisões de arquitetura e interface em docs/ e referenciar na issue. Incluir testes positivos, negativos, de isolamento por conta e concorrência quando aplicável. Validar autorização no servidor e usar parâmetros SQL. Nunca registrar segredos ou dados pessoais.

Para cada novo SHA exigir revisão do outro dev, arquiteto se muda arquitetura, e QA independente no preview. QA registra URL, SHA, critérios, testes, evidências e decisão explícita no PR, incluindo PC, celular, teclado e erros em mudanças de tela. Falha ou ausência bloqueia. Apenas após todos os aceites liberar manualmente o mesmo código com variáveis de produção. Não promover artefato com segredos de preview. QA confirma produção com dados sintéticos isolados e sem modificar dados reais. Se falhar, voltar à versão aprovada anterior.
