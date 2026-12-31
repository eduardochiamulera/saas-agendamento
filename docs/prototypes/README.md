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

## Decisões para implementação

- Usar menu lateral e formulários em duas colunas quando houver espaço. No celular, recolher a navegação e empilhar os campos sem mudar sua ordem de leitura.
- Exibir dia, semana e mês em ambas as versões. No celular, priorizar o dia para manter horários e nomes legíveis. Mostrar o fuso da empresa. Manter bloqueios gerais ao selecionar um colaborador.
- Abrir os formulários de reserva e bloqueio em diálogo, ocupando a tela no celular. Conter o foco durante a edição, permitir fechar pelo teclado e devolver o foco à origem.
- Identificar o serviço em conflito e manter todos os dados ao ajustar seu horário. Informar a soma conhecida e sinalizar separadamente valores em aberto.
- Usar texto além da cor para comunicar estados. Em Angular, usar controles semânticos, rótulos persistentes, foco visível, alvos de toque de pelo menos 44 px e mensagens de erro associadas aos campos.

Os desenhos registram um estado de cada fluxo. Validar interação, acessibilidade, erros e adaptação a outras larguras no preview em cada tarefa.
