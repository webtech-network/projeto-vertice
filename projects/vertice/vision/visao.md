# Visão do Vértice (backlog) — RASCUNHO v2

> **ATENÇÃO — LEIA PRIMEIRO:** o backlog anterior (`anterior/`) é só um **rascunho**.
> **Nada dele foi implementado**, nunca foi aprovado nem executado. Só o que está em
> `specs/` existe de fato no produto.
>
> **Origem deste texto:** specs do Vértice (estado em 2026-12-01), decisões da reunião e
> mensagens do dono do produto. **(fato)** = vem de specs ou do que o dono disse.
> **(a confirmar)** = lacuna, não requisito.
>
> **Mapa dos arquivos desta pasta** (um arquivo por módulo):
>
> | Arquivo | Conteúdo |
> | --- | --- |
> | `visao.md` | esta visão geral |
> | `modulo-dashboard.md` | Dashboard (+ produtividade) |
> | `modulo-canvas-tools.md` | Canvas Tools (cursos e integração com o Canvas) |
> | `modulo-projetos-tarefas.md` | Projetos (novo) e Tarefas (existente, a polir) |
> | `modulo-trilhas.md` | Trilhas de aprendizagem |
> | `modulo-comunidades.md` | Comunidades (adiado) |
> | `modulo-patrocinadores.md` | Patrocinadores (adiado) |
> | `contexto-arquitetura-trilha.md` | arquitetura atual (só contexto, não é o módulo Trilhas) |
> | `fonte-projetos-chatgpt.md` | fonte do módulo Projetos (conversa e imagem) |
> | `anterior/` | backlog e histórias antigas (**rascunho, nada implementado**) |

## 1. O que é o Vértice (fato, das specs)

App web (Next.js + Supabase self-hosted) de **organização pessoal e acadêmica para
professores**, com o Canvas LMS como integração opcional e geração de questões por IA.
Também atende alunos (visão de aluno em atividades, mensagens e pendências). Sessão via
Supabase Auth (Google, GitHub, Canvas, passkey); dados no Postgres com RLS e Realtime;
token do Canvas e chaves de IA no Vault; PWA instalável; um CLI de importação de questões.
O Canvas é a fonte de verdade de cursos, alunos, atividades e mensagens; o Vértice guarda
só cache (e dados próprios: tarefas, projetos, ambientes, notas, preferências).

## 2. Aonde o dono quer chegar (fato, relatado pelo dono)

O Vértice deixa de ser uma coleção de ferramentas e vira uma plataforma organizada em
**módulos**, com **dashboard de widgets** como página inicial, cada módulo contribuindo com
seus próprios widgets. Em **Canvas Tools**, cada papel do Canvas (aluno, professor, etc.)
tem widgets específicos. Dois módulos são novos (**Projetos** e **Trilhas**), um existe e
será polido (**Tarefas**), e dois ficam para depois (**Comunidades** e **Patrocinadores**).

### 2.1 Módulos e situação

| Módulo | Situação | Existe hoje? | Arquivo |
| --- | --- | --- | --- |
| Dashboard (+ produtividade) | **Entra na v1** | Sim (home com widgets, a evoluir) | `modulo-dashboard.md` |
| Canvas Tools | **Entra na v1** | Sim (cursos, mensagens, correção, importação, pares, engajamento) | `modulo-canvas-tools.md` |
| Projetos | **Entra na v1** | Só agrupador básico de tarefas; a página "Ambiente do projeto" é nova | `modulo-projetos-tarefas.md` |
| Tarefas | **Entra na v1** (polir) | Sim (Kanban, Eisenhower, Tabela) | `modulo-projetos-tarefas.md` |
| Trilhas de aprendizagem | **Entra na v1** (decidido depois da reunião, que a tinha adiado) | Não | `modulo-trilhas.md` |
| Comunidades | **Adiado** (v2 ou tardio) | Não | `modulo-comunidades.md` |
| Patrocinadores | **Adiado** (v2 ou tardio) | Não | `modulo-patrocinadores.md` |

### 2.2 Princípios declarados pelo dono

- **Dashboard por widgets**, com widgets por módulo e, em Canvas Tools, por papel.
- **Visão do aluno:** Canvas Tools hoje é voltado ao professor. Haverá um dashboard de
  widgets do aluno e, ao clicar numa matéria, a visão do aluno daquele curso (por curso, não
  por conta). Isso **não existe** na master hoje, além das pendências do aluno.
- **Trilhas sem distinção entre aluno e professor**: qualquer usuário cria trilhas, públicas
  ou privadas, de tema livre ou ligadas a uma turma do Canvas.
- **IA com as chaves dos próprios usuários** (já é o modelo atual de integrações de IA).
- **Projetos** segue a visão da imagem enviada: um ambiente de projeto composto de widgets.
- Tarefas é polida, com ênfase em **calendário** e **dashboard**, ligados a Tarefas.

### 2.3 Divisão do trabalho (fato)

Duas frentes, por campus da PUC-Minas:

| Frente | Campus | Mentor |
| --- | --- | --- |
| 1 | **Lourdes** | Alexandre Lacerda |
| 2 | **Coração Eucarístico** | Abner |

**Quem faz qual módulo ainda não foi decidido.** Comunidades e Patrocinadores serão
separados em "2 módulos para cada frente" (sentido exato a confirmar).

## 3. O que já existe (fato, das specs)

- **Canvas:** painel de cursos com filtro por papel, página do curso em abas, atividades por
  prazo, importação de questões, correção com rubrica, avaliação por pares, engajamento de
  alunos, mensagens com IA, pendências.
- **IA:** integrações multi-instância (OpenAI, Gemini, Claude, Z.ai, DeepSeek), gerador de
  questões, prompts personalizáveis.
- **Organização:** tarefas (3 visões), projetos básicos, ambientes com seleção múltipla,
  anotações por curso, home em widgets, calendário de prazos.
- **Plataforma:** perfil, tema claro/escuro/sistema, PWA, conexões GitHub e Google,
  tutorial e página Sobre.

Limitações conhecidas: New Quizzes não é importável; 401/403 do Canvas vira "vazio"; "já
encerradas" = prazo vencido, não "entregue".

## 4. Backlog anterior — RASCUNHO, NADA IMPLEMENTADO (fato)

> **NADA do backlog anterior foi implementado.** É apenas um rascunho de 26/11/2026 (autor
> Alexandre Lacerda de Melo, revisor Abner Cordeiro de Almeida), feito antes da reunião. Não
> há item "existente" ali. Detalhes em `anterior/`.

- 65 itens (39 "obrigatórios", 26 "opções") em 6 épicos: A Cursos por papel, B Dashboard
  adaptativo, C Calendário funcional, D Visão de aluno nos cursos, E Ideias criativas,
  F Fundações e qualidade; 5 sprints de ~2 semanas propostos.
- Problemas que ele apontava (não verificados): validação de destinatário/turma no servidor
  em aviso coletivo; dados locais permanecem após logout; Canvas pode não informar o papel;
  sem testes automáticos nem CI.
- **O dashboard desse rascunho (grade Bento) não será como descrito.** O Épico B precisa ser
  reavaliado à luz de "widgets por módulo". Os demais épicos podem continuar valendo, **mas
  isso precisa ser confirmado item a item** com o dono.

## 5. Lacunas gerais (a confirmar com o dono)

- **Escopo exato da v1** em cada módulo, e quanto do rascunho anterior ainda vale.
- **Quem faz o quê** entre Lourdes e Coração Eucarístico; como as frentes se coordenam.
- **Prazos e capacidade** das duas frentes; quando é "segunda versão".
- **Usuários e métricas:** quantos usuários reais hoje; como medir sucesso.
- **Restrições:** instituição, LGPD (dados de alunos), custo de IA (chaves dos usuários).
- **Como os módulos se conectam** (navegação, dashboard, Projetos × Trilhas × Tarefas).
- **O que significa "produtividade"** no manuscrito da reunião.

Cada arquivo de módulo traz suas lacunas específicas.

## 6. Espaço livre para o dono

(ideias, feedbacks, prazos, decisões…)
