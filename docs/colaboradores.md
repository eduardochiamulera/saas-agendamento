# Equipe · [issue 3](https://github.com/eduardochiamulera/saas-agendamento/issues/3)

A rota #/colaboradores identifica cada pessoa por nome e cor. A seleção de faixas parte do expediente salvo. Sem faixa, o profissional fica indisponível. A edição preserva o e-mail de acesso. Alterações de identidade pertencem à administração de usuários.

Aplicar db/003-employees.sql após #2 e #6. Exigir accounts(id), users(account_id,id,email,status), id UUID automático, unicidades por conta e id ou e-mail normalizado, status pending sem privilégios e opening_hours. A role da API não deve ser dona das tabelas nem ter BYPASSRLS. Conceder leitura e gravação necessárias e usar app.account_id local à transação. O adaptador employeeContext nega tudo até #7 verificar a sessão e restringir ambas as ações a ADM. Não liberar antes dessa integração.

A escrita serializa pela conta e compara versão. O teste SQL em banco vazio cobre isolamento por FK, duplicação, conflito de versão, exclusão GiST e expediente alterado. Em preview, disparar duas edições da mesma versão em paralelo e exigir um sucesso e um 409. Tentar editar ID de outra conta e confirmar que nada mudou. Verificar em desktop e celular a quarta com pausa, dia indisponível, teclado e erro sem perda de dados.

#8 e #10 devem validar o contrato de appointment_items(period,employee_id,appointment_id,account_id) e appointments(id,account_id,status) com scheduled e confirmed antes de habilitar reservas. Alteração incompatível reverte e exibe aviso. #9 deverá habilitar a ação de bloqueio com o profissional preenchido, preservando a grade semanal.
