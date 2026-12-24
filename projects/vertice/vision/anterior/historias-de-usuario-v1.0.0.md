# Vértice v1.0.0 — O que vai ser feito

> **AVISO (adicionado em 2026-12-01): estas histórias são apenas um RASCUNHO. NADA do que está aqui foi implementado.**

| Campo | Valor |
| --- | --- |
| **Versão** | Rascunho v1 |
| **Autor** | Alexandre Lacerda de Melo |
| **Revisado por** | Abner Cordeiro de Almeida |
| **Contribuinte** | Abner Cordeiro de Almeida |
| Dashboard do aluno | [Protótipo no Figma](https://www.figma.com/design/qolbbzwjDbpEwsUiLcyYP3/V%C3%A9rtice-%C2%B7-Dashboard-do-aluno?node-id=27-158) |
| Prévia do dashboard | [Abrir a grade Bento](prototipo-dashboard/index.html) |
| Data | 26/11/2026 |
| Documento principal | [backlog-v1.0.0.md](backlog-v1.0.0.md) |

**Como ler.** Cada item abaixo é uma coisa que será feita, explicada em palavras simples. Os itens do **escopo da versão** têm prioridade (Crítica ou Alta) e tamanho: **P** pequeno, **M** médio, **G** grande. As **opções** não estão no escopo: o time decide na planning, olhando a importância e o trabalho de cada uma (P, M ou G). A proposta de sprints está no [backlog](backlog-v1.0.0.md#7-proposta-de-sprints) e na [planilha Excel](backlog-v1.0.0.xlsx).



## Épico A — Cursos por papel

### No escopo da versão

**Definir papéis e troca de visão no curso** — Crítica · tamanho P · Sprint 1

Em cada curso, o seletor no topo mostra somente os papéis que o usuário tem naquele curso. Quem tem mais de um pode alternar entre Aluno (student), Editor (staff) e Professor. A visão inicial usa a ordem Professor, Editor, Aluno. Com um único papel, a visão abre diretamente. Papel desconhecido cai na interface de aluno, com acesso restrito aos recursos autorizados.

*Depende de:* —

**Resolver papéis e permissões por curso** — Crítica · tamanho M · Sprint 1

A rota do curso expõe os vínculos confirmados. A resolução de papéis retorna as visões disponíveis e a inicial. A interface usa a visão ativa e o servidor valida cada ação pelo vínculo, pelo curso e pelo alvo.

*Depende de:* Definir papéis e troca de visão no curso; Preparar os testes automáticos

**Aluno abre o curso em Atividades** — Alta · tamanho P · Sprint 2

O aluno entra direto na aba Atividades e não vê a aba Alunos. Se tentar abrir essa aba pelo endereço, é levado de volta para a aba inicial.

*Depende de:* Resolver papéis e permissões por curso

**Aba Resumo para o aluno** — Alta · tamanho G · Sprint 2

Nova aba que mostra o que está atrasado, o que vence em breve e a nota atual do aluno naquele curso. Sem pendências, mostra "Nada pendente neste curso". Se o professor escondeu a nota, mostra "Nota não disponível".

*Depende de:* Resolver papéis e permissões por curso; Aluno abre o curso em Atividades

**Proteger destinatários das mensagens** — Crítica · tamanho G · Sprint 1

A mensagem individual exige destinatários explícitos e autorizados. O aviso coletivo tem um modo próprio, alvo explícito e confirmação com nome da turma e quantidade de destinatários. O servidor valida o tipo, o curso, a turma, os destinatários e a permissão de enviar avisos coletivos.

*Depende de:* Resolver papéis e permissões por curso

**Restringir ações de gestão ao curso e à turma** — Alta · tamanho G · Sprint 1

Publicações de curso e atividades, distribuição de tarefas, correções, importação, pares e engajamento exigem permissão para a ação no curso e, quando aplicável, turma explícita. O mesmo vale quando a ação começa no dashboard de professor, staff ou member.

*Depende de:* Proteger destinatários das mensagens

### Opções para decidir

- **Arquivos do aluno e botão Entregar** (importância M · trabalho M). Mostrar ao aluno só os arquivos que ele pode abrir e um botão "Entregar" que leva à atividade no Canvas.
- **Filtro de papéis mais acessível** (importância P · trabalho M). Usar o filtro de papéis da lista de cursos só pelo teclado e mostrar mensagens claras quando não há cursos ou quando o Canvas falha.
- **Visões próprias para TA, designer e observador** (importância P · trabalho M). Dar a TA, designers e observadores visões próprias de acordo com as permissões de cada vínculo.

## Épico B — Dashboard adaptativo

### No escopo da versão

**Detalhar a personalização do dashboard no Figma** — Crítica · tamanho M · Sprint 4

Usar como base o dashboard de aluno já desenhado no Figma. Acrescentar os estados da personalização para aluno e professor, com grade Bento, catálogo por perfil, seleção de widgets e restauração do padrão. Documentar as regras do desktop, mobile e perfil misto.

*Depende de:* Definir papéis e troca de visão no curso

**Dashboard por tipo de usuário** — Crítica · tamanho G · Sprint 4

O dashboard descobre se a pessoa é professor, aluno ou os dois (em cursos diferentes). "A corrigir" usa só os cursos em que ela é professor, e "a fazer" só os cursos em que é aluno.

*Depende de:* Resolver papéis e permissões por curso; Preparar os testes automáticos; Dados de exemplo do Canvas para testes; Favoritos independentes no Vértice

**Base dos widgets e migração dos atuais** — Crítica · tamanho G · Sprint 4

Criar um jeito padrão de montar widgets, com os estados carregando, erro (com "Tentar novamente") e vazio, e passar os 8 widgets atuais para ele sem mudar a aparência.

*Depende de:* Detalhar a personalização do dashboard no Figma

**Guardar o layout do dashboard no banco** — Crítica · tamanho M · Sprint 4

Criar a tabela que salva o layout de cada pessoa, com proteção para que ninguém acesse o layout de outra.

*Depende de:* Detalhar a personalização do dashboard no Figma

**Salvar, validar e restaurar o layout** — Alta · tamanho G · Sprint 5

Carregar o layout salvo, voltar ao padrão se ele estiver inválido ou desatualizado e gravar a configuração quando a pessoa clicar em **Salvar layout**.

*Depende de:* Guardar o layout do dashboard no banco; Base dos widgets e migração dos atuais

**Escolher widgets na grade Bento** — Alta · tamanho G · Sprint 5

No desktop, o modo **Personalizar** permite incluir ou ocultar widgets do catálogo do perfil. A grade Bento organiza os cards em uma ordem definida e cada widget usa o formato previsto no design. **Últimas notas** reúne os lançamentos e a média por disciplina em um único card.

**Salvar layout** guarda a seleção de widgets por usuário e perfil. **Cancelar** recupera a última versão salva. **Restaurar padrão** recupera o arranjo inicial, que pode ser salvo como a nova configuração.

*Depende de:* Base dos widgets e migração dos atuais; Salvar, validar e restaurar o layout

**Adaptar o dashboard no celular** — Alta · tamanho M · Sprint 5

Empilhar os widgets em uma coluna como padrão. Quando dois widgets compactos couberem com legibilidade, podem dividir uma linha. Em larguras menores, ficam empilhados. A seleção salva se reflete no celular.

*Depende de:* Base dos widgets e migração dos atuais

**Widgets de próximas entregas e mensagens não lidas** — Alta · tamanho G · Sprint 5

Mostrar as próximas entregas (atrasadas em destaque, depois por prazo, no máximo 8), juntando atividades do Canvas e tarefas do Vértice com a origem de cada uma, e as 5 mensagens não lidas mais recentes.

*Depende de:* Dashboard por tipo de usuário; Base dos widgets e migração dos atuais

**Mostrar Meu dia na saudação e como widget no celular** — Alta · tamanho G · Sprint 5

No desktop, Meu dia é um resumo fixo na faixa de saudação Olá, [nome], ao lado de Sua próxima entrega é. No mobile, é um widget. A lista considera atrasos, itens de hoje, correções pendentes e os próximos prazos em até sete dias, conforme o perfil.

*Depende de:* Dashboard por tipo de usuário; Criar e editar itens pessoais no calendário

### Opções para decidir

- **Navegar pelo catálogo de widgets com o teclado** (importância M · trabalho G). Permitir incluir ou ocultar widgets pelo catálogo e confirmar a seleção com o teclado.
- **Widgets de notas recentes e progresso** (importância G · trabalho G). Mostrar as últimas notas lançadas e, por disciplina, a nota atual e as pendências.
- **Deixar o dashboard do professor mais bonito** (importância M · trabalho M). Melhorar a organização, o espaçamento e o contraste do dashboard do professor, mantendo o menu lateral sempre escuro.
- **Dashboard sem Canvas conectado ou sem cursos** (importância M · trabalho P). Orientar quem é novo: botão "Conectar Canvas" quando não há conexão e uma dica de como favoritar cursos quando não há favoritos.

## Épico C — Calendário funcional

### No escopo da versão

**Definir agenda, recorrência e integração com o Canvas** — Crítica · tamanho M · Sprint 3

O fluxo Novo permite criar atividade, tarefa ou evento no calendário, incluindo reunião, com dia, horário ou dia inteiro e repetição opcional. A especificação cobre fuso, séries, sincronização automática de itens do Canvas e vínculo de tarefa pessoal a atividade ou avaliação.

*Depende de:* —

**Datas locais corretas** — Crítica · tamanho P · Sprint 3

Criar funções únicas para tratar datas, para o calendário e as tarefas concordarem sobre o dia. Exemplo: um prazo às 02:30 (UTC) do dia 4 cai no dia 3 no horário de Brasília. Testado em dois fusos.

*Depende de:* Preparar os testes automáticos

**Disponibilizar o fluxo Novo no dashboard** — Crítica · tamanho M · Sprint 3

Reusar o fluxo de criação e edição de tarefas e disponibilizar no menu Novo: Atividade, Tarefa e Evento no calendário. Eventos incluem reuniões. Atividade criada pelo usuário no Vértice é pessoal. A publicação para uma turma segue VTX-107.

*Depende de:* Definir agenda, recorrência e integração com o Canvas

**Clicar em um dia do calendário** — Crítica · tamanho M · Sprint 3

Dia sem tarefas: abre direto a janela "Nova tarefa", com o prazo daquele dia e o estágio à escolha. Dia com tarefas: abre o painel do dia, que tem embaixo o botão "Adicionar nova tarefa", e esse botão abre a mesma janela. Fechar sem salvar não cria nada.

*Depende de:* Datas locais corretas; Disponibilizar o fluxo Novo no dashboard

**Criar e editar itens pessoais no calendário** — Crítica · tamanho G · Sprint 3

O painel do dia lista itens, deixa abrir ou editar os itens pessoais e oferece o fluxo Novo. Criar ou editar permite escolher dia, horário ou dia inteiro e frequência de repetição. O item salvo aparece na data correspondente sem recarregar.

*Depende de:* Datas locais corretas; Disponibilizar o fluxo Novo no dashboard; Clicar em um dia do calendário

**Sincronizar o Canvas e evitar entradas duplicadas** — Alta · tamanho M · Sprint 3

Importar automaticamente atividades, avaliações com data e eventos do Canvas aos quais a pessoa tem acesso. Identificar por origem, curso, tipo e ID do item. Quando uma tarefa pessoal se vincula a uma atividade ou avaliação, renderizar uma entrada com a referência do Canvas e acesso à tarefa pessoal.

*Depende de:* Criar e editar itens pessoais no calendário

**Calendário acessível por teclado e leitor de tela** — Alta · tamanho M · Sprint 3

Andar pelos dias com as setas, abrir com Enter, trocar de mês com PageUp e PageDown, e cada dia ser lido com a data e a quantidade de itens ("4 de dezembro, 2 itens").

*Depende de:* Clicar em um dia do calendário

**Calendário, dashboard e Kanban sempre em dia** — Alta · tamanho M · Sprint 3

Criar, mover ou concluir uma tarefa aparece em todos esses lugares sem recarregar, mesmo se a mudança veio de outra aba ou aparelho, e tudo atualiza ao voltar a ficar online.

*Depende de:* Criar e editar itens pessoais no calendário

**Alternar visualizações do calendário e destacar hoje** — Alta · tamanho G · Sprint 4

Adicionar seletor no topo para Dia, 3 dias, Semana, Mês e Ano, com navegação e botão Hoje. Na visão anual, dias com itens exibem bolinhas coloridas como indicadores resumidos. A legenda identifica a origem ou o tipo e há rótulo acessível com a contagem.

*Depende de:* Criar e editar itens pessoais no calendário; Datas locais corretas

**Vincular uma tarefa a atividade ou avaliação do Canvas** — Alta · tamanho M · Sprint 3

Pelo fluxo Novo, permitir que o usuário procure um item do Canvas ao qual tem acesso e vincule uma tarefa existente ou recém-criada. Oferecer também a ação Adicionar às minhas tarefas na atividade, com prazo preenchido. O vínculo alimenta a unificação no calendário.

*Depende de:* Clicar em um dia do calendário; Sincronizar o Canvas e evitar entradas duplicadas

### Opções para decidir

- **Mudar a data de uma tarefa pelo calendário** (importância M · trabalho G). Alterar a data pelo menu ou arrastando a tarefa para outro dia.

## Épico D — Visão de aluno nos cursos

### No escopo da versão

**Validar a nova visão do curso com conta de aluno** — Crítica · tamanho M · Sprint 2

Abrir o PR como etapa de trabalho. Usar uma conta de aluno para testar navegação, notas, entregas, mensagens e isolamento das ferramentas de gestão antes do merge.

*Depende de:* Redesenhar a tabela e a tela do curso para o aluno; Proteger destinatários das mensagens

**Testar papéis, notas e destinatários da visão de aluno** — Alta · tamanho M · Sprint 2

Testar seleção de papel por curso, nota truncada, destinatários explícitos, permissão de envio coletivo e isolamento entre turmas. Incluir regressão do acesso do aluno às próprias atividades.

*Depende de:* Preparar os testes automáticos; Resolver papéis e permissões por curso; Proteger destinatários das mensagens; Restringir ações de gestão ao curso e à turma

**Revisar e integrar o PR da visão de aluno** — Crítica · tamanho M · Sprint 2

Abrir um PR sobre a master atualizada para começar a revisão. O merge vem depois do redesenho, dos testes automáticos, da documentação e da validação com conta de aluno.

*Depende de:* Validar a nova visão do curso com conta de aluno; Testar papéis, notas e destinatários da visão de aluno; Atualizar a documentação da visão de aluno

**Atualizar a documentação da visão de aluno** — Alta · tamanho P · Sprint 2

Atualizar as specs com a rota de destinatários, os papéis do usuário, a submissão do aluno nas atividades e o envio com destinatários.

*Depende de:* Definir papéis e troca de visão no curso; Redesenhar a tabela e a tela do curso para o aluno

**Professor pré-visualiza o curso como aluno** — Alta · tamanho G · Sprint 2

Oferecer Ver como aluno na tela do curso para professor autorizado. Mostrar um indicador de prévia e um botão para sair. A prévia usa a visibilidade de conteúdo do aluno, com dados demonstrativos onde seriam exibidas notas ou submissões.

*Depende de:* Resolver papéis e permissões por curso; Redesenhar a tabela e a tela do curso para o aluno

**Redesenhar a tabela e a tela do curso para o aluno** — Alta · tamanho G · Sprint 2

Redesenhar toda a tabela de Atividades e revisar a hierarquia da tela do curso. Dar destaque para próximas entregas e pendências, com colunas de atividade, tipo, prazo, situação, nota e ação. Preservar as regras de nota e acesso ao envio no Canvas. Em telas estreitas, usar uma disposição legível com os mesmos dados essenciais.

*Depende de:* Resolver papéis e permissões por curso; Aluno abre o curso em Atividades; Aba Resumo para o aluno

## Épico E — Ideias criativas

### Opções para decidir

- **Primeiros passos por tipo de usuário** (importância M · trabalho M). Lista de primeiros passos para quem entra pela primeira vez, diferente para aluno e professor.
- **Exportar prazos para a agenda (.ics)** (importância M · trabalho M). Baixar os prazos em um arquivo .ics para importar no Google Agenda ou no Outlook.
- **Mapa de calor de carga** (importância P · trabalho M). Mostrar quais semanas concentram mais entregas.
- **Lembretes de prazo por notificação** (importância M · trabalho G). Avisar o usuário no navegador antes do prazo de uma atividade ou tarefa.
- **Busca global (Ctrl+K)** (importância M · trabalho G). Uma caixa de busca que acha tarefas, cursos e atalhos de qualquer tela.
- **Resumo semanal** (importância M · trabalho G). Resumo da semana com entregas, notas e pendências, com texto de IA opcional.
- **Metas semanais leves** (importância P · trabalho M). O aluno define uma meta (por exemplo, concluir 5 tarefas) e acompanha o progresso no dashboard.
- **Minicalendário e linha do tempo da disciplina** (importância M · trabalho G). Usar a mesma agenda e os mesmos itens, filtrados pela disciplina no minicalendário. A linha do tempo da disciplina é uma visualização cronológica desses itens.
- **Plano de estudo sugerido por IA** (importância M · trabalho G). Sugerir um plano de estudo a partir dos prazos e da carga do próprio aluno, com a opção de revisar.
- **Tarefas criadas automaticamente a partir do Canvas** (importância G · trabalho G). Oferecer uma automação opcional para transformar prazos importados do Canvas em tarefas pessoais. A agenda já recebe os prazos pela sincronização.
- **Alunos em risco no dashboard do professor** (importância M · trabalho G). Mostrar no dashboard os 5 alunos com maior risco, com link para o relatório.

## Épico F — Fundações e qualidade

### No escopo da versão

**Preparar os testes automáticos** — Crítica · tamanho P · Sprint 1

Configurar o Vitest para rodar todos os testes com "npm test", com pelo menos um teste real.

*Depende de:* —

**Verificação automática dos PRs (CI)** — Alta · tamanho G · Sprint 1

Todo PR passa a rodar instalação, testes, build e checagem das specs, e o resultado é obrigatório. Também corrigir a checagem das specs, que falha no Windows.

*Depende de:* Preparar os testes automáticos

**Limpar dados locais ao sair da conta** — Crítica · tamanho M · Sprint 1

Limpar IndexedDB, armazenamento local e de sessão do Vértice e caches do service worker ao sair. Evitar que uma aba aberta repopule os dados da sessão encerrada. Preferências gravadas na conta podem ser recarregadas no próximo login do titular.

*Depende de:* —

**Acesso ao Canvas mais resistente** — Alta · tamanho G · Sprint 3

Definir tempo limite, tentar de novo com espera quando o Canvas pedir calma (erros 429 e 5xx) e limitar a 4 chamadas ao mesmo tempo, para o dashboard não travar.

*Depende de:* Preparar os testes automáticos

**Foco visível e janelas que prendem o foco** — Alta · tamanho M · Sprint 1

Mostrar contorno de foco em tudo que o teclado alcança e fazer as janelas (modais) prenderem o foco, fecharem com Esc e devolverem o foco ao fechar.

*Depende de:* —

**Roteiro de teste para o professor validar** — Crítica · tamanho P · Sprint 1

Criar um checklist por PR (o que testar, resultado esperado, como rodar a branch e o que não foi validado) e um modelo de PR. O professor registra "validado" ou "reprovado".

*Depende de:* —

**Dados de exemplo do Canvas para testes** — Alta · tamanho M · Sprint 1

Criar respostas de exemplo do Canvas (professor, aluno e misto), sem dados reais, para testar sem depender do Canvas.

*Depende de:* Preparar os testes automáticos

**Favoritos independentes no Vértice** — Alta · tamanho M · Sprint 2

A ação atual grava nos favoritos da própria conta no Canvas. Guardar os favoritos do Vértice como preferência por conta e contexto Canvas, usando os IDs dos cursos. Ajustar as telas que consomem favoritos do Vértice e definir uma transição para contas que já usam os favoritos do Canvas.

*Depende de:* —

### Opções para decidir

- **Erros padronizados e logs sem dados pessoais** (importância M · trabalho G). Respostas de erro no mesmo formato, logs sem dados de aluno e uma rota de saúde que confere o banco.
- **Excluir ambiente de verdade** (importância M · trabalho P). Um ambiente excluído não pode voltar a aparecer depois de recarregar.
- **README e .env.example corretos** (importância P · trabalho P). Atualizar o README e o .env.example para quem entra no projeto conseguir subir tudo lendo.
- **Corrigir o "definir como padrão" das integrações de IA** (importância M · trabalho M). Marcar uma integração de IA como padrão não pode apagar os outros campos dela.
- **Segurança: endereços internos, limites e cabeçalhos** (importância G · trabalho G). Bloquear endereços internos nas integrações de IA, limitar o uso por usuário e incluir cabeçalhos de segurança.
- **Migrações do banco versionadas** (importância M · trabalho G). Um jeito de aplicar as mudanças do banco que registra o que já foi aplicado.
- **Links perigosos em anotações e consentimento do Analytics** (importância M · trabalho M). Neutralizar links "javascript:" nas anotações e só carregar o Google Analytics depois do consentimento.
