# Módulo Projetos / Tarefas

> Estado: **entra na v1**. **Tarefas já existe** e precisa de polimento. **Projetos começa do
> zero**. O backlog anterior (`anterior/`) é só **rascunho; nada dele foi implementado**.
> Fontes de Projetos: `fonte-projetos-chatgpt.md` (conversa e imagem do dono).

## Papel do módulo

Organização pessoal e de trabalho do usuário: **tarefas** do dia a dia e **projetos** como
ambientes de trabalho. No manuscrito da reunião, "Projetos / Tarefas" está marcado como
**entra**, com um visto ao lado de Tarefas (a página que já existe).

## Parte 1 — Tarefas (existente, a polir)

### O que já existe (fato, de `capabilities/tasks.md`, `workspaces.md`)

- Três visões: **Kanban** (BACKLOG, BLOCK, TODO, DOING, DONE), **Eisenhower** (urgente ×
  importante) e **Tabela**; arrastar e soltar entre colunas e quadrantes.
- Campos: status, urgente/importante, prioridade 0–9, prazo, referências ao Canvas (curso,
  atividade, aluno).
- Busca por título, descrição e tags; filtros; agrupar por projeto; densidade dos cards;
  exportar e importar.
- Dados no Postgres (RLS por usuário), Realtime entre dispositivos, soft delete, cache local.
- **Projetos já existem em forma básica**: agrupam tarefas e se ligam a **ambientes**
  (workspaces).
- **Ambientes (workspaces):** agrupam projetos e cursos; seleção múltipla; "Base" exclusivo.

### Desejo do dono

- Tarefas **precisa de melhoria** ("polir"), em particular **calendário e dashboard**, com
  **ligação entre eles e Tarefas**.

### Pontos do rascunho anterior (proposta, nunca implementada; confirmar se vale)

Calendário no estilo Google Agenda (Dia, 3 dias, Semana, Mês, Ano), criar tarefa clicando
em um dia, tarefa ligada a atividade do Canvas, recorrência, Kanban acessível por teclado e
toque. Nada disso existe hoje.

## Parte 2 — Projetos (do zero)

### Visão desejada (imagem do dono; detalhes em `fonte-projetos-chatgpt.md`)

Página **"Ambiente do projeto"**: mesa de trabalho com **widgets móveis, redimensionáveis e
recolhíveis**, botão **Editar layout**, busca e configurações. A imagem é um protótipo
conceitual com **dados fictícios** (projeto "GRADER"). Widgets mostrados:

| Widget | Conteúdo | Ação rápida |
| --- | --- | --- |
| Pessoas | contatos com função; e-mail e conversa | + Associar contato |
| Documentos | arquivos e pastas (Google Drive, OneDrive) | + Associar documento |
| Repositórios | repositório, branch principal, issues abertas, pull requests | — |
| Conversas e links | conversas (ex.: ChatGPT) e referências web | + Adicionar referência |
| Agenda | próximo compromisso | + Agendar reunião |
| Metas e indicadores | barras de progresso | — |
| Tarefas | lista curta com estado | Acessar gestão de tarefas |
| Atenção pessoal | meta semanal em anel; cadeado (privado) | Registrar dedicação |

Conceito (hipótese do ChatGPT, não decisão): "central de contexto e ação" para reduzir o
custo de alternar entre projetos; evolução em 4 etapas (workspace manual → conectado →
acionável → inteligente).

### Lacunas (para o Iago perguntar)

- O que de Projetos entra na **v1** (a imagem é o desejo; o recorte, não).
- Integrações reais (Drive, OneDrive, GitHub, contatos): v1 ou só com referência manual?
- "Atenção pessoal" e gamificação: como funciona, é privada?
- Relação com o módulo **Projetos já existente** (agrupador de tarefas) e com **ambientes**:
  substitui, evolui ou convive?
- Relação com **Trilhas**: o "Projeto Final" de uma trilha é um projeto deste módulo?
- Quem faz Projetos/Tarefas: Lourdes, Coração Eucarístico ou ambos (**não decidido**).
