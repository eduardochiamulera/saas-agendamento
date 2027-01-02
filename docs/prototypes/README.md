# Registro de decisões de interface

Cada SVG reúne duas vistas estáticas com dados fictícios. “Horário” é um nome provisório. Os números seguem a ordem de refinamento do backlog e independem dos identificadores do GitHub.

| Tela | Estado representado |
| --- | --- |
| [Empresa](1.svg) | Quarta-feira com dois períodos de funcionamento |
| [Colaboradores](2.svg) | Edição de disponibilidade dentro dos períodos da empresa |
| [Serviços](3.svg) | Preço fixo e seleção de profissionais elegíveis |
| [Clientes](4.svg) | Edição com CPF mascarado e verificação de duplicidade por conta |
| [Grupos](5.svg) | Leitura e escrita configuradas separadamente |
| [Acesso](6.svg) | Recuperação com código de uso único antes de autenticar |
| [Agenda](7.svg) | Mês no computador e dia no celular com filtro por profissional |
| [Bloqueios](8.svg) | Bloqueio individual e alternativa para toda a empresa |
| [Agendamento](9.svg) | Conflito na segunda etapa com confirmação desabilitada |
| [Dashboard](10.svg) | Quantidade por status no mês selecionado |
| [Navegação e agenda da empresa](11.svg) | Menu autenticado, agenda da empresa e retorno ao Início em computador e celular |
| [Colaborador e usuário](12.svg) | Vínculo obrigatório com usuário e horários selecionáveis ou digitáveis |
| [Grupos separados](13.svg) | Cadastro de grupo em tela própria, com retorno ao rascunho do colaborador |

## Decisões para implementação

- Usar menu lateral e formulários em duas colunas quando houver espaço. No celular, recolher a navegação e empilhar os campos sem mudar sua ordem de leitura.
- Exibir dia, semana e mês em ambas as versões. No celular, priorizar o dia para manter horários e nomes legíveis. Mostrar o fuso da empresa. Manter bloqueios gerais ao selecionar um colaborador.
- Abrir os formulários de reserva e bloqueio em diálogo, ocupando a tela no celular. Conter o foco durante a edição, permitir fechar pelo teclado e devolver o foco à origem.
- Identificar o serviço em conflito e manter todos os dados ao ajustar seu horário. Informar a soma conhecida e sinalizar separadamente valores em aberto.
- Usar texto além da cor para comunicar estados. Em Angular, usar controles semânticos, rótulos persistentes, foco visível, alvos de toque de pelo menos 44 px e mensagens de erro associadas aos campos.

Os desenhos registram um estado de cada fluxo. Validar interação, acessibilidade, erros e adaptação a outras larguras no preview em cada tarefa.

## Revisão de navegação proposta

As telas 11–13 são propostas para as issues #34 (menu e voltar), #35 (Grupos e Usuários separados), #36 (horários), #37 (Agenda da empresa) e #38 (vínculo usuário–colaborador). Dependem de validação do PO e arquitetura antes da implementação.

- A entrada pública conserva Entrar, Criar conta e Recuperar senha. Após autenticar, Início mostra apenas ações autorizadas. O menu inclui Agenda da empresa quando há leitura de Agenda. Grupos e Usuários são destinos distintos conforme permissão. Todas as telas internas oferecem Voltar para Início. Formulários de autenticação voltam à entrada pública.
- Agenda da empresa começa em Todos e permite filtrar por colaborador, status e período. Mês, semana e dia são acessíveis em computador e celular. Vazio, erro de rede e 403 têm mensagens distintas. O menu recolhido no celular mantém a mesma ordem de leitura.
- Um colaborador tem um usuário vinculado obrigatoriamente e exclusivamente dentro da conta. A ficha mostra seleção de usuário existente ou criação prévia de usuário. Os grupos pertencem ao usuário e não definem a função de colaborador. Cadastrar grupo abre a tela de Grupos e retorna ao rascunho preservado. Nenhum formulário de grupo aparece na ficha.
- Salvar um novo usuário e salvar um grupo ocorre em telas próprias e separadas da ficha do colaborador. Se a sessão terminar ou a conta mudar, descartar o rascunho anterior antes de exibir dados da nova conta.
- Início e fim usam controle de hora com seletor e entrada manual HH:mm. Aceitar digitação por teclado, normalizar e validar ordem e expediente. Mostrar o erro junto ao campo, preservar valores inválidos para correção e não salvar silenciosamente.
- Os desenhos incluem dados sintéticos. Implementação deve validar foco, navegação por teclado, controles de pelo menos 44 px, rótulos persistentes, contraste, estados de carregamento, vazio, 403 e falha de rede em PC e celular.
