---
title: Papel na visão do curso
status: implemented
domain: canvas
updated: 2026-12-08
---

# Papel na visão do curso

> O papel da pessoa (Professor, Tutor, Designer, Aluno, Observador) **só muda a visão ao clicar em
> um curso**. Fora de um curso (Dashboard, Tarefas, Mensagens, Perfil) não há indicador nem
> seletor de papel. Product Brief 1.0: RF-019, RF-023, UC-002.

## Comportamento

- **Escopo**: o papel vale **apenas na visão do curso** — a tela cheia `/courses/[courseId]` e a
  expansão do curso em `/courses` (`CourseWorkspaceTabs`). Cada curso tem o papel que a pessoa
  tem **nele**: pode ser aluna num curso e professora em outro.
- **Selo do papel no Topbar** (`ViewRoleSwitcher`): aparece só em `/courses/[courseId]`. Mostra o
  **ícone do próprio papel** e o nome — Aluno = `GraduationCap`, Professor = `Presentation`,
  Tutor = `UserCog`, Designer = `Palette`, Observador = `Eye` (os mesmos ícones do filtro "Papel"
  de `/courses` e da coluna "Meu papel"). O `title` diz "Seu papel neste curso: <papel>".
- **Mais de um papel no curso**: em vez do selo, o Topbar mostra os papéis que a pessoa tem
  naquele curso como opções (ícone + nome); a escolhida define a visão **daquele curso** e fica
  guardada por curso. Não afeta outros cursos.
- **Qual é "o curso aberto"**: o da URL (`/courses/[courseId]`) ou o expandido na lista de
  `/courses`; `CourseWorkspaceTabs` registra o id em `src/lib/activeCourseStore.js` enquanto está
  montado, e o Topbar lê dali (a lista não muda a URL).
- **Sem papel confirmado, sem selo**: enquanto o status do Canvas não chegou (ou falhou), nada é
  exibido; no modo legado o selo "Aluno" só aparece quando a conta é confirmadamente só de aluno.
- **Modo legado (flag desligada)**: a visão Professor/Aluno escolhida também vale só para o curso
  (`active_role_by_course`); sem escolha no curso, vale a visão padrão da conta.
- **Fora de um curso** o `ViewRoleSwitcher` não renderiza nada.
- **Dashboard fica de fora**: a página inicial será refeita como painel de widgets. Quando isso
  existir, a pessoa poderá escolher widgets conforme o papel que tem nos cursos; até lá, o
  dashboard atual segue como está e não é tratado por esta spec.

## Arquivos-chave

- [ViewRoleSwitcher.jsx](src/components/ViewRoleSwitcher.jsx) ·
  [ViewRoleProvider.jsx](src/components/ViewRoleProvider.jsx) (`useRole(courseId)`) ·
  `src/lib/roles/activeRole.js` · `Topbar.jsx`.

## Decisões

- [ADR-0027](../decisions/0027-sistema-de-roles-e-visao-ativa.md) e
  [ADR-0028](../decisions/0028-roles-granulares-e-guardas-api.md) (atualizados em 2026-12-08:
  o papel passou a valer só na visão do curso).

## Dependências

- [course-workspace.md](course-workspace.md) · [course-browser.md](course-browser.md) ·
  [atividades.md](atividades.md)
