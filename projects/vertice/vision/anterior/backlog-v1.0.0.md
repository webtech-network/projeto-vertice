# Vértice v1.0.0 — Backlog da versão

> **AVISO (adicionado em 2026-12-01): este backlog é apenas um RASCUNHO. NADA do que está aqui foi implementado.**

| Campo | Valor |
| --- | --- |
| **Versão** | Rascunho v1 |
| **Autor** | Alexandre Lacerda de Melo |
| **Revisado por** | Abner Cordeiro de Almeida |
| **Contribuinte** | Abner Cordeiro de Almeida |
| Dashboard do aluno | [Protótipo no Figma](https://www.figma.com/design/qolbbzwjDbpEwsUiLcyYP3/V%C3%A9rtice-%C2%B7-Dashboard-do-aluno?node-id=27-158) |
| Prévia do dashboard | [Abrir a grade Bento](prototipo-dashboard/index.html) |
| Data | 26/11/2026 |
| Uso | Sprint planning de 27/11/2026, 16h |
| Janela inicial | 27/11 a 11/12/2026, referência para a Sprint 1 |
| Complemento | [historias-de-usuario-v1.0.0.md](historias-de-usuario-v1.0.0.md) (o que vai ser feito, item por item) · [backlog-v1.0.0.csv](backlog-v1.0.0.csv) |

---

## 1. Resumo

**Objetivo.** Ajustar a experiência de aluno e professor em cursos, dashboard e calendário. Proteger mensagens e ações de turma, separar os favoritos do Canvas e limpar dados locais no logout.

**Escopo da versão.** **39 histórias obrigatórias** em cinco épicos, propostas para cinco sprints. As **26 opções** ficam para decisão do time na planning.

**Tamanho.** P = pequeno, M = médio, G = grande. No escopo: **6 · 18 · 15 (P / M / G)**. A medida orienta a divisão do trabalho.

**Arquivos de apoio.** [Histórias de usuário](historias-de-usuario-v1.0.0.md) · [Planilha Excel](backlog-v1.0.0.xlsx) · [CSV](backlog-v1.0.0.csv)

## 2. Como o site vai ficar

### 2.1 Cursos

- A tela do curso usa os vínculos do usuário naquele curso. O seletor no topo oferece Aluno (student), Editor (staff) e Professor conforme os papéis disponíveis. Com um único papel, já abre nele. Com vários, a ordem inicial proposta é Professor, Editor, Aluno. Sem papel identificado, abre a interface de aluno com acesso restrito aos recursos autorizados.
- Redesenhar Atividades para que o aluno encontre prazos, situação da entrega, notas e ações. Manter a nota no formato nota / pontos, Dispensa (rótulo existente “Dispensado”) ou traço, com até duas casas truncadas.
- Professor pode abrir **Ver como aluno**, uma prévia somente leitura da organização e do conteúdo visível. Notas e submissões na prévia usam dados demonstrativos.
- Mensagem individual exige destinatários explícitos. Professor ou editor com permissão pode enviar aviso coletivo, por exemplo, por um imprevisto, após selecionar a turma e confirmar o público.
- Publicar curso ou atividade e distribuir tarefa exige curso e turma autorizados. O servidor recusa alvo ausente, divergente ou fora do escopo, inclusive quando a ação parte do dashboard de professor, staff ou member.

### 2.2 Dashboard

- Usar o dashboard de aluno já desenhado como base visual. A grade Bento mantém o arranjo visual do dashboard. No modo **Personalizar**, alunos e professores escolhem quais widgets aparecem. **Salvar layout** guarda essa seleção por usuário e perfil. **Últimas notas** mantém os lançamentos e a média por disciplina no mesmo card.
- No desktop, a faixa “Olá, [nome]” mantém “Sua próxima entrega é” e traz o resumo **Meu dia** ao lado. No celular, “Meu dia” aparece como widget.
- No celular, a base é uma coluna. Uma linha pode ter até dois widgets compactos quando couberem com legibilidade. Abaixo, os demais cards seguem empilhados. O layout usa a seleção salva e a edição da grade fica no desktop.
- O dashboard organiza prazos do Canvas e tarefas do Vértice por urgência. O professor vê correções pendentes dos cursos em que tem permissão. Cada widget tem estados de carregamento, erro e vazio.

### 2.3 Calendário

- Adotar a organização do Google Calendar. O menu **Novo** permite criar Atividade, Tarefa ou Evento no calendário, incluindo reunião, com data, horário ou dia inteiro e recorrência opcional.
- Atividades, avaliações e eventos do Canvas entram automaticamente. Se uma tarefa pessoal for vinculada a uma atividade ou avaliação importada, a agenda mostra uma entrada com acesso ao item do Canvas e à tarefa.
- Clique em dia vazio abre “Nova tarefa” com a data preenchida e estágio à escolha. Dia com itens abre o painel do dia com a lista e a ação “Adicionar nova tarefa”. O item aparece ao salvar.
- O topo oferece **Dia, 3 dias, Semana, Mês e Ano**, com botão Hoje e legenda. Na visão anual, bolinhas indicam datas com itens e têm rótulo acessível. O destaque de hoje acompanha a virada do dia local.
- Como opção, o minicalendário de cada disciplina mostra uma linha do tempo filtrada dos mesmos itens do calendário geral.

---

## 3. Decisões e dúvidas

**Decisões**
- Aviso coletivo exige turma confirmada e permissão de envio. Envio individual exige destinatário autorizado. Publicação e distribuição seguem os limites autorizados do curso e da turma.
- O dashboard personalizável será detalhado no Figma, usando o painel de aluno existente. A agenda terá cinco visões e sincronização automática com o Canvas.
- Favoritos do Vértice serão independentes. O logout limpa dados armazenados localmente no navegador.
- Usar PRs pequenos, combinar janelas com o professor e validar a visão de aluno com uma conta real.

**Para a planning**
- Combinar a validação de professor e as permissões de TA, designer, observador e member por ação e vínculo.
- Escolher biblioteca da grade, armazenamento do layout, integração do fluxo Novo e regras de fuso.
- Decidir como migrar favoritos já usados e se cursos sem estrela entram no dashboard.
- Confirmar capacidade e datas das próximas sprints.

## 4. Épicos

| Épico | Nome | Itens | No escopo | Opções | Tamanho P / M / G |
| --- | --- | --- | --- | --- | --- |
| A | Cursos por papel | 9 | 6 | 3 | 2 / 1 / 3 |
| B | Dashboard adaptativo | 13 | 9 | 4 | 0 / 3 / 6 |
| C | Calendário funcional | 11 | 10 | 1 | 1 / 7 / 2 |
| D | Visão de aluno nos cursos | 6 | 6 | 0 | 1 / 3 / 2 |
| E | Ideias criativas | 11 | 0 | 11 | — |
| F | Fundações e qualidade | 15 | 8 | 7 | 2 / 4 / 2 |
|  | **Total** | 65 | 39 | 26 | 6 / 18 / 15 |

### 4.1 Épico A — Cursos por papel (9 histórias, 6 no escopo e 3 opções)

A visão inicial e o seletor dependem dos papéis do usuário naquele curso. Mensagens coletivas, publicações e tarefas de turma exigem alvo explícito e autorização compatível com a ação.

**No escopo da versão**

| Implementação | Prioridade | Tamanho | Sprint proposta |
| --- | --- | --- | --- |
| Definir papéis e troca de visão no curso | Crítica | P | Sprint 1 |
| Resolver papéis e permissões por curso | Crítica | M | Sprint 1 |
| Aluno abre o curso em Atividades | Alta | P | Sprint 2 |
| Aba Resumo para o aluno | Alta | G | Sprint 2 |
| Proteger destinatários das mensagens | Crítica | G | Sprint 1 |
| Restringir ações de gestão ao curso e à turma | Alta | G | Sprint 1 |

**Opções para decidir**

| Implementação | Importância | Trabalho | Sprint proposta |
| --- | --- | --- | --- |
| Arquivos do aluno e botão Entregar | M | M | A definir |
| Filtro de papéis mais acessível | P | M | A definir |
| Visões próprias para TA, designer e observador | P | M | A definir |

### 4.2 Épico B — Dashboard adaptativo (13 histórias, 9 no escopo e 4 opções)

O painel usa o dashboard de aluno do Figma como base para uma grade Bento personalizável por alunos e professores. A seleção de widgets é salva por usuário e perfil.

**No escopo da versão**

| Implementação | Prioridade | Tamanho | Sprint proposta |
| --- | --- | --- | --- |
| Detalhar a personalização do dashboard no Figma | Crítica | M | Sprint 4 |
| Dashboard por tipo de usuário | Crítica | G | Sprint 4 |
| Base dos widgets e migração dos atuais | Crítica | G | Sprint 4 |
| Guardar o layout do dashboard no banco | Crítica | M | Sprint 4 |
| Salvar, validar e restaurar o layout | Alta | G | Sprint 5 |
| Escolher widgets na grade Bento | Alta | G | Sprint 5 |
| Adaptar o dashboard no celular | Alta | M | Sprint 5 |
| Widgets de próximas entregas e mensagens não lidas | Alta | G | Sprint 5 |
| Mostrar Meu dia na saudação e como widget no celular | Alta | G | Sprint 5 |

**Opções para decidir**

| Implementação | Importância | Trabalho | Sprint proposta |
| --- | --- | --- | --- |
| Navegar pelo catálogo de widgets com o teclado | M | G | A definir |
| Widgets de notas recentes e progresso | G | G | A definir |
| Deixar o dashboard do professor mais bonito | M | M | A definir |
| Dashboard sem Canvas conectado ou sem cursos | M | P | A definir |

### 4.3 Épico C — Calendário funcional (11 histórias, 10 no escopo e 1 opções)

Agenda pessoal com horários, reuniões, recorrência, itens sincronizados do Canvas e visualizações de um dia a um ano.

**No escopo da versão**

| Implementação | Prioridade | Tamanho | Sprint proposta |
| --- | --- | --- | --- |
| Definir agenda, recorrência e integração com o Canvas | Crítica | M | Sprint 3 |
| Datas locais corretas | Crítica | P | Sprint 3 |
| Disponibilizar o fluxo Novo no dashboard | Crítica | M | Sprint 3 |
| Clicar em um dia do calendário | Crítica | M | Sprint 3 |
| Criar e editar itens pessoais no calendário | Crítica | G | Sprint 3 |
| Sincronizar o Canvas e evitar entradas duplicadas | Alta | M | Sprint 3 |
| Calendário acessível por teclado e leitor de tela | Alta | M | Sprint 3 |
| Calendário, dashboard e Kanban sempre em dia | Alta | M | Sprint 3 |
| Alternar visualizações do calendário e destacar hoje | Alta | G | Sprint 4 |
| Vincular uma tarefa a atividade ou avaliação do Canvas | Alta | M | Sprint 3 |

**Opções para decidir**

| Implementação | Importância | Trabalho | Sprint proposta |
| --- | --- | --- | --- |
| Mudar a data de uma tarefa pelo calendário | M | G | A definir |

### 4.4 Épico D — Visão de aluno nos cursos (6 histórias, 6 no escopo e 0 opções)

Redesenhar a tela do curso e toda a tabela de Atividades com foco nas entregas, nas notas e nas ações do aluno. O professor tem prévia somente leitura para conferir a organização da disciplina.

**No escopo da versão**

| Implementação | Prioridade | Tamanho | Sprint proposta |
| --- | --- | --- | --- |
| Validar a nova visão do curso com conta de aluno | Crítica | M | Sprint 2 |
| Testar papéis, notas e destinatários da visão de aluno | Alta | M | Sprint 2 |
| Revisar e integrar o PR da visão de aluno | Crítica | M | Sprint 2 |
| Atualizar a documentação da visão de aluno | Alta | P | Sprint 2 |
| Professor pré-visualiza o curso como aluno | Alta | G | Sprint 2 |
| Redesenhar a tabela e a tela do curso para o aluno | Alta | G | Sprint 2 |

### 4.5 Épico E — Ideias criativas (11 histórias, 0 no escopo e 11 opções)

Opções para a planning, com importância e esforço relativos. A linha do tempo da disciplina pode ser uma visualização do minicalendário, filtrada sobre a agenda geral.

**Opções para decidir**

| Implementação | Importância | Trabalho | Sprint proposta |
| --- | --- | --- | --- |
| Primeiros passos por tipo de usuário | M | M | A definir |
| Exportar prazos para a agenda (.ics) | M | M | A definir |
| Mapa de calor de carga | P | M | A definir |
| Lembretes de prazo por notificação | M | G | A definir |
| Busca global (Ctrl+K) | M | G | A definir |
| Resumo semanal | M | G | A definir |
| Metas semanais leves | P | M | A definir |
| Minicalendário e linha do tempo da disciplina | M | G | A definir |
| Plano de estudo sugerido por IA | M | G | A definir |
| Tarefas criadas automaticamente a partir do Canvas | G | G | A definir |
| Alunos em risco no dashboard do professor | M | G | A definir |

O vínculo de tarefa com o Canvas (VTX-501) entrou no Épico C. A prévia do professor (VTX-505) entrou como obrigatória no Épico D.

### 4.6 Épico F — Fundações e qualidade (15 histórias, 8 no escopo e 7 opções)

Inclui proteção de dados no logout e favoritos independentes. A ação de favoritar atual grava na conta Canvas. A proposta é armazenar a preferência no Vértice por usuário e contexto.

**No escopo da versão**

| Implementação | Prioridade | Tamanho | Sprint proposta |
| --- | --- | --- | --- |
| Preparar os testes automáticos | Crítica | P | Sprint 1 |
| Verificação automática dos PRs (CI) | Alta | G | Sprint 1 |
| Limpar dados locais ao sair da conta | Crítica | M | Sprint 1 |
| Acesso ao Canvas mais resistente | Alta | G | Sprint 3 |
| Foco visível e janelas que prendem o foco | Alta | M | Sprint 1 |
| Roteiro de teste para o professor validar | Crítica | P | Sprint 1 |
| Dados de exemplo do Canvas para testes | Alta | M | Sprint 1 |
| Favoritos independentes no Vértice | Alta | M | Sprint 2 |

**Opções para decidir**

| Implementação | Importância | Trabalho | Sprint proposta |
| --- | --- | --- | --- |
| Erros padronizados e logs sem dados pessoais | M | G | A definir |
| Excluir ambiente de verdade | M | P | A definir |
| README e .env.example corretos | P | P | A definir |
| Corrigir o "definir como padrão" das integrações de IA | M | M | A definir |
| Segurança: endereços internos, limites e cabeçalhos | G | G | A definir |
| Migrações do banco versionadas | M | G | A definir |
| Links perigosos em anotações e consentimento do Analytics | M | M | A definir |

---

## 5. Problemas encontrados

- **Grave:** o fluxo de mensagem coletiva precisa validar o alvo da turma e a permissão no servidor.
- **Grave:** ao sair da conta, os dados locais continuam no navegador.
- **Grave:** o Canvas pode não informar o papel da pessoa no curso. Com a regra nova, um professor poderia ser tratado como aluno.
- **Grave:** não há testes automáticos nem verificação automática, e a checagem das specs falha no Windows.
- O resumo do dashboard mistura cursos em que a pessoa é professor e em que é aluno.
- No calendário só dá para clicar em dias que têm itens, e o dia de "hoje" não se atualiza.
- O dashboard só considera cursos favoritos. A estrela atual do Vértice grava nos favoritos da conta Canvas.
- Só a página de Tarefas cria tarefas; o dashboard não.
- O Kanban não funciona por teclado nem por toque.
- Documentação desatualizada (spec do dashboard, README e .env.example).

---

## 6. Quem vê o quê no curso

| Ação | Aluno | Editor (staff) | Professor |
| --- | --- | --- | --- |
| Ver atividades, notas próprias, mensagens e tarefas pessoais | Conforme acesso | Conforme vínculo e acesso | Conforme vínculo e acesso |
| Enviar mensagem individual | Destinatários autorizados | Destinatários autorizados | Destinatários autorizados |
| Enviar aviso coletivo | Indisponível | Com permissão e turma confirmada | Com permissão e turma confirmada |
| Publicar curso ou atividade e distribuir tarefa | Indisponível | Com permissão e alvo explícito | Com permissão e alvo explícito |
| Correção, importação, pares e engajamento | Indisponível | Conforme permissão no curso | Conforme permissão no curso |
| Ver como aluno | Visão própria | Visão Aluno quando há esse vínculo | Prévia somente leitura. Visão Aluno quando há esse vínculo |

TA, designer, observador e member só recebem visões e ações compatíveis com os vínculos confirmados e com as permissões do Canvas. Escolher uma visão na interface não altera a autorização do servidor.

---

## 7. Proposta de sprints

Proposta inicial de **cinco sprints de aproximadamente duas semanas**, com quatro pessoas como referência. Confirmar capacidade e janelas com o professor na planning. As datas das sprints seguintes ficam a combinar.

| Sprint | Entrega | Validação |
| --- | --- | --- |
| 1. Permissões e privacidade | Definir os papéis por curso, validar destinatários e limitar publicações e tarefas à turma escolhida. Entregar logout, CI e base de testes. | Professor valida aviso coletivo e isolamento de turmas. Aluno valida mensagem individual e logout em duas contas. |
| 2. Curso do aluno e favoritos | Redesenhar a tabela do curso, entregar o seletor de papéis e a prévia de professor, validar com aluno real e separar os favoritos do Canvas. | Revisar o PR com conta de aluno e validar a prévia com o professor. Conferir favoritos antes e depois nas duas plataformas. |
| 3. Agenda e integração Canvas | Entregar o fluxo Novo, horários, recorrência, painel do dia, importação automática, vínculo sem duplicatas e atualização entre telas. | Criar reunião recorrente e vincular tarefa a uma avaliação. Confirmar uma entrada após sincronizar de novo. |
| 4. Visualizações da agenda e base do dashboard | Entregar Dia, 3 dias, Semana, Mês e Ano na agenda. Prototipar a personalização em Figma e preparar catálogo, perfis e persistência. | Validar o protótipo com aluno e professor e revisar navegação e leitura do calendário. |
| 5. Dashboard Bento e validação final | Salvar os widgets escolhidos na grade Bento. Integrar Meu dia na faixa desktop e como widget mobile e testar o conjunto da versão. | Recarregar um layout salvo, restaurar o padrão e conferir o painel em desktop e celular real. |

**Ordem de entrega.** Primeiro, proteger destinatários e turmas. Depois, validar o curso do aluno e entregar a agenda. O dashboard usa a agenda e o protótipo do Figma como base. Se faltar capacidade, dividir as histórias G em entregas menores e manter a revisão antes do merge.

**Planejamento inicial.** A janela de 27/11 a 11/12/2026 vira referência para a Sprint 1. As demais janelas dependem da capacidade e da validação de aluno e professor. As opções ficam a definir na planning.

---

## 8. Testes e validação

- **Aluno real:** validar a tela redesenhada, notas, seletor quando houver papéis múltiplos, destinatários, agenda, favoritos e logout com duas contas.
- **Professor:** validar a prévia do aluno, um aviso coletivo legítimo e a rejeição de destinatários ou alvos fora da turma. Conferir que ações de gestão ficam no curso e na turma escolhidos.
- **Automatizados:** papéis, destinatários, escopo de publicação, formatação de notas, datas e fusos, recorrência, vínculo e sincronização do Canvas, favoritos do Vértice, priorização e proteção do layout.
- **Teste geral:** login, cursos, atividades, importação, correção, pares, mensagens, tarefas, ambientes e perfil.
- **Celular e acessibilidade:** testar 375×812, 768×1024 e um aparelho real. Conferir uma coluna, pares compactos, foco, teclado e leitor de tela no calendário, seletor e diálogos.
- Usar dados fictícios em fixtures. Registrar as validações de aluno e professor nos PRs correspondentes.

---

## 9. O que precisa estar pronto para entregar

1. Papéis e alvos validados no servidor em mensagens, publicações e tarefas de turma. Aviso coletivo legítimo validado pelo professor.
2. Nova visão do curso, com a tabela de atividades redesenhada, papéis disponíveis no seletor e a prévia obrigatória do professor. PR integrado após validação com conta de aluno real.
3. Dashboard Bento com escolha e persistência de widgets, faixa inicial com Meu dia no desktop e widget Meu dia no celular.
4. Agenda cria itens com data, horário e repetição. Sincroniza o Canvas automaticamente, unifica vínculos e navega de Dia a Ano.
5. Logout limpa dados locais. Favoritos do Vértice persistem sem gravar no Canvas. CI, foco e teclados validados.

**Publicação.** Aplicar a migração aditiva de `dashboard_layouts` antes do deploy e validar as preferências de favoritos. A opção de desligar a personalização da grade fica para decisão técnica.

**Rollback.** Planejar o retorno do aplicativo e a preservação das preferências salvas antes da implantação.

---

## 10. Riscos

| Risco | Impacto | O que fazer |
| --- | :-: | --- |
| Professor sem tempo para testar nas janelas | Alto | Marcar as janelas na planning; usar dados de exemplo e testes automáticos |
| Escopo maior que a capacidade de revisão | Alto | Ajustar capacidade na planning, com PRs pequenos e revisões por sprint |
| Professor tratado como aluno porque o Canvas não informou o papel | Alto | O curso passa a trazer o papel da pessoa |
| Vazamento de dado de aluno (mensagem em massa, logs, cache local) | Alto | Bloqueio no servidor, limpeza ao sair, sem dados reais |
| Canvas limitar as chamadas | Alto | Deixar o acesso mais resistente antes dos widgets pesados |
| Observador acessar dados da turma fora da autorização | Médio | Checar a permissão do vínculo no servidor |
| Visão de aluno falhar com aluno real; biblioteca do grid incompatível; conflitos no CSS | Médio | Testar cedo; plano B em CSS; PRs pequenos |
