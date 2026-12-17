---
title: Cursos na visão do aluno
status: implemented
domain: canvas
updated: 2026-12-16
---

# Cursos na visão do aluno

> `/courses` na visão Aluno ([course-roles.md](course-roles.md)): todos os cursos de aluno numa
> tela. Origem: protótipo `vertice-prototipo-cursos-estudante`, no
> [Design System Bento](../platform/design-system-bento.md).

## Comportamento

- **Cabeçalho editorial**: eyebrow `CANVAS TOOLS / CURSOS`, título `Painel de Cursos` e, à direita, pílula de resumo com `Pendências` (total de entregas atrasadas) e `Aprovação 60+` (cursos que já atingiram 60 pontos dentre os avaliados), ao lado do botão de informações.
- **Cursos**: os de `student` em `user_roles` (observador fica de fora até a Q-005), publicados e
  dentro do workspace ativo. Favoritos no quadro
  principal; os demais em "Outros cursos" recolhível com badge numérico (abre automaticamente se a conta não tiver nenhum curso favoritado). Quando o `course_code` iniciar com código numérico (4+ dígitos, ex.: `(4350100)`), exibe o selo **Teórico** (terminado em `00`) ou **Lab** (demais finais).
- **Resumo** no topo: "Você tem N entregas atrasadas, M para hoje e K nas próximas duas semanas",
  só dos favoritos. Cursos cujas atividades não carregaram são citados.
- **Comece por aqui**: as 3 entregas abertas mais urgentes (favoritos, janela de 14 dias).
  Sem nenhuma na janela, a faixa vira **"Nada por agora · Tudo em dia"**, com a próxima entrega
  depois da janela (clicável) e quantas foram entregues / já têm nota no semestre; o resumo some.
- **Controles**: busca (curso; atividade só nos cursos já carregados), ordenar (prazo mais próximo, maior pontuação, mais difícil de passar, ordem alfabética) e Mapa | Cartões. Cartões é o padrão inicial (a última escolha fica salva em
  `vertice:student-courses-layout`); abaixo de 1240 px, sempre cartões.
- **Cartões Bento**: grade responsiva de até 3 colunas (`1` mobile, `2` tablet, `3` desktop) com cartões de altura uniforme estruturados em 4 grupos (cabeçalho com iniciais, subtítulo e favorito; progresso acadêmico com barra de pontos, meta de 60 e badge de situação; bloco de próxima atividade com mini linha do tempo ou janela sem entregas; mensagens e arquivos recentes) mais rodapé de Anotações. Paleta de superfícies escopada em `.courses-bento` apenas para `/courses`.
- **Mapa**: uma linha por curso; colunas Curso, linha do tempo semanal (Antes + 7 dias da semana exibida, com navegação entre semanas `<`, `>` e atalho `Hoje`, hoje e fim de semana marcados), Notas, Mensagens, Arquivos, Anotações. Na coluna Antes, entregas atrasadas de semanas anteriores aparecem agrupadas em pontinhos pequenos clicáveis; nos dias da semana, cada entrega é um círculo cujo tamanho cresce com os pontos e cor indica situação (atrasada, hoje/amanhã, a entregar, entregue). Abaixo da linha do tempo, a próxima entrega em texto. Legenda abaixo do quadro.
- **Notas**: só as atividades da seleção da aba Notas — a salva pelo aluno ou, sem ela, a
  "Seleção inteligente (100 pts)" ([student-grades.md](student-grades.md)). Ganhos de corrigidos,
  barra ganhos | em jogo | perdidos com a marca de 60% (ADR-0029) e frase "Precisa de X% do
  resto" / "Já passou dos 60" / "60 fora do alcance".
- **Mensagens**: conversa mais recente (caixa de entrada, só favoritos). **Arquivos**: o mais
  recente. **Anotações**: primeira linha. No mapa, essas colunas e Notas são centralizadas.
- **Painel**: clicar em qualquer resumo abre o curso naquela seção num painel ao lado
  (`CourseWorkspaceTabs` do curso, visão aluno). Exceção em **Mensagens** (nos modos Cartões e Mapa): clicar abre primeiro um pop-up animado com as mensagens recentes do curso e o botão **"Ver visualização completa"** para abrir a aba completa de Mensagens no painel; clicar diretamente numa mensagem do pop-up abre a aba Mensagens já com aquela conversa expandida e em foco. Clicar no resumo de **Arquivos** abre a aba Arquivos já com o arquivo em destaque (`highlight`) e em foco. Clicar numa entrega (círculo, "Comece por aqui"
  ou a próxima entrega em texto) abre Atividades com aquela atividade expandida e em foco. Com o painel aberto (≥ 960 px) a lista vira uma
  coluna compacta com atalhos por seção; trocar de curso mantém a seção. Abaixo de 960 px o painel
  ocupa a tela, com "Cursos" para voltar. Esc fecha e devolve o foco.
  O curso aberto fica na URL (`?curso=&secao=`): abrir empilha uma entrada no histórico, trocar
  de curso ou seção só substitui, e o "Voltar" do navegador fecha o painel e volta à lista.
- **Estados por célula**: carregando, vazio, falha ("Não carregou · Tentar de novo"), isolados
  por curso.
- **Não entregue**: na aba Atividades (visão aluno), atividade vencida, sem entrega e sem nota
  ganha o botão "Marcar como não entregue", primeiro da coluna Ações (clicar de novo desfaz). Marcada, ela
  sai do resumo, de "Comece por aqui" e da linha do tempo, e conta como nota 0 no placar e na
  aba Notas.
  Se o Canvas registrar entrega ou nota, vale o Canvas.
- **Fora do recorte**: contador de novidades.

## Arquivos-chave

- [StudentCourseOverview.jsx](src/components/StudentCourseOverview.jsx) ·
  `src/lib/studentOverview.js` (regras puras, testadas em `tests/studentOverview.test.mjs`) ·
  estilos `.so-*` em `src/app/design-system.css`.

## Dados e persistência

- Por curso: `GET /api/canvas/courses/[id]/assignments?include=submission` (prazos, entregas e
  notas) e `.../files`; caixa de entrada global (`/api/canvas/messages`); anotação do
  `courseNotesRepo`. Tudo via TanStack Query (mesmas chaves das abas do curso).
- Não entregues: `{ [courseId]: assignmentId[] }` em localStorage
  (`vertice:missed-assignments`, `src/lib/missedAssignments.js`) com write-through para
  `ui_preferences.missed_assignments jsonb` (migração `20_ui_preferences_missed_assignments.sql`).

## Dependências

- [course-roles.md](course-roles.md) · [course-workspace.md](course-workspace.md) ·
  [student-grades.md](student-grades.md)
