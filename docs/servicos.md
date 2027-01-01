# Catálogo · [issue 4](https://github.com/eduardochiamulera/saas-agendamento/issues/4)
#/servicos permite editar duração em horas e minutos, moeda em reais, cobrança aberta sem preço ou fixa e selecionar profissionais ativos. Escrita sem leitura recebe apenas opções de equipe, sem registros do catálogo. Leitura sem escrita não recebe o formulário.

Aplicar db/004-services.sql após #6 e #3. Exigir role sem BYPASSRLS e sem propriedade das tabelas. O adaptador catalogContext usa a sessão validada em #7. O cadastro usa versionamento otimista e lock da conta, que também deve preceder desativação de usuário e criação de reserva. Trigger impede a perda do último elegível. #10 deve copiar valores, duração e descrição na criação. O catálogo não altera reservas.

Testar no preview PC e celular o cadastro de 1h30, rejeição de 60 minutos no campo de minutos, preço negativo, abertura sem preço, seleção vazia ou de outra conta, formulário por teclado e leitura e escrita independentes. Disparar dois PATCH para a mesma versão e exigir um 409. Conferir isolamento em duas sessões. O script tests/services.sql exige um banco descartável vazio.
