---
title: Cursos na visão do aluno
status: implemented
domain: canvas
updated: 2026-12-17
---

# Cursos na visão do aluno

> `/courses` na visão Aluno ([course-roles.md](course-roles.md)): todos os cursos de aluno numa
> tela, no [Design System Bento](../platform/design-system-bento.md). Cartões e mapa:
> [student-course-views.md](student-course-views.md). Não entregue:
> [student-missed-assignments.md](student-missed-assignments.md).

## Comportamento

- **Cabeçalho**: `CANVAS TOOLS / CURSOS`, `Painel de Cursos` e a pílula `Pendências`
  (atrasadas) · `Aprovação 60+` (cursos com 60+ dentre os avaliados), no recorte do resumo.
- **Cursos**: os de `student` em `user_roles` (observador fora até a Q-005), publicados e no
  workspace ativo. Favoritos no quadro principal; os demais em "Outros cursos" (badge com o
  número; abre sozinho se não houver favorito).
- **Resumo**: "Você tem N entregas atrasadas, M para hoje e K nas próximas duas semanas", só
  dos favoritos já carregados (todos, se não houver favorito); cursos que falharam são citados.
- **Comece por aqui**: as 3 entregas abertas mais urgentes (janela de 14 dias). Sem nenhuma,
  vira **"Nada por agora · Tudo em dia"**, com a próxima entrega (clicável) e quantas foram
  entregues / têm nota no semestre.
- **Controles**: busca (curso; atividade só nos já carregados), ordenar (prazo mais próximo,
  maior pontuação, mais difícil de passar, ordem alfabética) e Mapa | Cartões.
- **Notas**: só a seleção da aba Notas — a salva pelo aluno ou a "Seleção inteligente (100 pts)"
  ([student-grades.md](student-grades.md)); meta de 60% (ADR-0029).
- **Painel**: clicar num resumo abre o curso naquela seção num painel ao lado
  (`CourseWorkspaceTabs`, visão aluno). Mensagens abre antes um pop-up com as recentes ("Ver
  visualização completa", ou clicar numa conversa a abre em foco). Arquivos abre com o mais
  recente em destaque; uma entrega abre Atividades com ela expandida.
- Com o painel aberto (≥ 960 px) a lista vira uma coluna compacta com atalhos na mesma ordem
  das abas do curso; abaixo disso o painel ocupa a tela. Esc fecha e devolve o foco.
- O curso aberto fica na URL (`?curso=&secao=`): abrir empilha no histórico, trocar só
  substitui, e o "Voltar" do navegador fecha o painel.
- **Estados por célula**: carregando, vazio, falha ("Não carregou · Tentar de novo").
- **Fora do recorte**: contador de novidades.

## Arquivos-chave

- `src/components/StudentCourseOverview.jsx` · `src/lib/studentOverview.js` (regras puras,
  testadas em `tests/studentOverview.test.mjs`) · estilos em `src/app/design-system.css`.

## Dados

- Por curso: `GET /api/canvas/courses/[id]/assignments?include=submission` e `.../files`;
  caixa de entrada global (`/api/canvas/messages`); anotação do `courseNotesRepo`. Tudo via
  TanStack Query (mesmas chaves das abas do curso).

## Dependências

- [course-roles.md](course-roles.md) · [course-workspace.md](course-workspace.md) ·
  [student-grades.md](student-grades.md)
