# Operação do SaaS

O PO consulta issues e PRs abertos e docs/memoria.md antes de escolher trabalho. Alinha critérios, dependências, riscos e contrato com o arquiteto. Convoca especialistas quando necessário. O arquiteto valida toda feature com ambos os devs. UI produz protótipo desktop e celular, validado por PO e arquitetura antes de implementar.

Uma issue, um responsável, um PR. O PO reserva a issue criando a referência remota task/<número> a partir de main pela API createRef do GitHub. Se já existe, parar e consultar o responsável. Registrar na issue o agente e o SHA inicial. Não reutilizar uma reserva de outro dev. A primeira tarefa usa task/infra. Nunca implementar duas issues no mesmo PR.

Antes do PR atualizar docs/memoria.md com número, responsável, decisões, riscos, testes, pendências e links. Versionar decisões de arquitetura e interface em docs/ e referenciar na issue. Incluir testes positivos, negativos, de isolamento por conta e concorrência quando aplicável. Validar autorização no servidor e usar parâmetros SQL. Nunca registrar segredos ou dados pessoais.

Para cada novo SHA exigir revisão do outro dev, arquiteto se muda arquitetura, e QA independente no preview. QA registra URL, SHA, critérios, testes, evidências e decisão explícita no PR, incluindo PC, celular, teclado e erros em mudanças de tela. Falha ou ausência bloqueia. Apenas após todos os aceites liberar manualmente o mesmo código com variáveis de produção. Não promover artefato com segredos de preview. QA confirma produção com dados sintéticos isolados e sem modificar dados reais. Se falhar, voltar à versão aprovada anterior.
