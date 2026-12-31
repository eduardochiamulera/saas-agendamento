# Clientes · [issue 5](https://github.com/eduardochiamulera/saas-agendamento/issues/5)
#/clientes separa consulta, detalhe e gravação. A página de busca recebe até 20 nomes e e-mails por vez. O nome pesquisado segue no cabeçalho X-Client-Search codificado para não compor a URL. Não registrar cabeçalhos, corpos ou parâmetros SQL. Os dados completos aparecem apenas no detalhe autorizado. A escrita isolada permite criar sem listar.

Executar db/005-clients.sql após #6 e substituir clientContext por sessão #7, hoje fechado. A transação usa a role agenda_app e o contexto de conta local. Índices parciais rejeitam CPF ou telefone repetidos na conta. Telefone único é proposta do PO e pode impedir familiares com mesmo contato. Conflitos de versão preservam os campos.

Em banco descartável vazio executar tests/clients.sql. Em preview usar conta de teste e dois cadastros simultâneos com mesmo telefone sintético novo. tests/client-race.mjs usa PREVIEW_URL, TEST_COOKIE e TEST_PHONE privados para validar 201 e 409. Confirmar edição mantendo telefone, acesso negado a ID de outra conta e CPF e telefone iguais em duas contas. Testar PC, celular e teclado.
