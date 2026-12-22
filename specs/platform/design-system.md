---
title: Sistema de design (tokens e primitivas)
status: implemented
domain: ux
updated: 2026-09-17
---

# Sistema de design (tokens e primitivas)

Os tokens e as primitivas compartilham a linguagem visual do Vértice.
[Layout do shell](routing-and-shell.md)

## Tokens de cor

As telas importam os papéis semânticos de `src/app/theme-tokens.css` pelo layout raiz.

- `--ds-page`, `--ds-surface` e `--ds-surface-support` definem o fundo, cartões e painéis de apoio.
- `--ds-text`, `--ds-text-soft` e `--ds-icon` definem as cores de leitura. A navegação e a abertura têm pares próprios.
- Botões principais usam `--ds-action-bg` com `--ds-action-fg`. Links, foco e seleção têm seus próprios tokens.
- Informação, sucesso, aviso, erro e avaliação têm pares de texto e fundo. Modais usam `--ds-overlay` com `--ds-overlay-blur`.
- Gráficos usam séries categóricas estáveis e uma escala de notas que acompanha a paleta. Prévias incorporadas, e-mails e PDFs usam as cores do conteúdo de destino.

## Tipografia e espaçamento Bento

Os tokens de `src/app/foundation-tokens.css` valem para Verde, Clássico e
Essencial nos dois modos. As famílias e a escala de espaço seguem a
[biblioteca de fundamentos no Figma](https://www.figma.com/design/qolbbzwjDbpEwsUiLcyYP3?node-id=89-1247).

- `--ds-font-serif` (Libre Baskerville) para títulos, `--ds-font-sans` (Inter)
  para leitura e controles e `--ds-font-mono` (IBM Plex Mono) para metadados e código.
- `--ds-space-xxs` a `--ds-space-xxxl` equivalem a 4, 8, 12, 16, 24, 32, 40 e
  48 px com a raiz em 16 px. Use `padding: var(--ds-space-m)` para um preenchimento de 16 px.
- `--ds-font-size-xxs` a `--ds-font-size-xxxl` equivalem a 11, 12, 14, 16,
  18, 20, 24 e 32 px com a raiz em 16 px.

## Temas e modos

- Sem `data-theme` → segue `prefers-color-scheme` do SO.
- `data-theme="light"` e `data-theme="dark"` aplicam o modo escolhido no Perfil ou no cabeçalho.
- `data-palette` identifica Verde, Clássico ou Essencial. A escolha de paleta fica no Perfil.
- O layout raiz restaura as preferências locais antes de renderizar a interface.
- No Clássico escuro, textos e ícones das superfícies escuras usam branco. Destaques e ações principais usam laranja. A abertura do Essencial usa amarelo nos dois modos.

## Dashboard

O aluno vê próximas tarefas, avaliações, avisos e últimas notas. O professor vê correções pendentes, próximas atividades, avisos e turmas. O lápis abre a seleção de widgets por perfil. [Dashboard do aluno no Figma](https://www.figma.com/design/qolbbzwjDbpEwsUiLcyYP3?node-id=115-2537) · [Dashboard do professor no Figma](https://www.figma.com/design/qolbbzwjDbpEwsUiLcyYP3?node-id=115-2722)

## Primitivas

- **Botões**: `.btn` base + `.btn-primary` / `.btn-secondary` / `.btn-ghost` /
  `.btn-sm` / `.btn-icon` / `.btn-lg`.
- **Abas**: `.tab-folder` (abas sobre o painel, mesclam com ele — QuizImportPanel,
  CourseWorkspaceTabs) × `.segmented` (toggle compacto) × `.profile-layout` (rail lateral
  com `.profile-sidebar`, para as 6 seções do perfil).
- **Tabela**: `.data-table` + `.data-table-wrap` (overflow-x no mobile) + `.th-sort-btn`.
- **Cartões/estados**: `.page` (card base), `.alert-*`, `.badge`, `.card-link`, `.modal`.
- **Grids**: `.spec-list`/`.spec-row` (header e linhas compartilham o mesmo
  `grid-template-columns`), `.profile-info`.

## Responsivo

- Breakpoints: `640px` (sidebar vira drawer off-canvas; botões viram só ícone) e `768px`
  (profile rail estreita para ícone-sobre-rótulo).
- Regra de layout: o que não pode encolher (tabelas, grids, `.tab-folder`) rola em
  `overflow-x: auto` dentro da própria caixa, em vez de esticar a página; flex items com
  conteúdo que não encolhe ganham `min-width: 0`.

## Acessibilidade

- `.sr-only` para texto de screen-reader; `aria-label`/`title` em botões só-ícone.
- Dicas (`title`) aparecem **imediatamente** via `InstantTooltip` (montado no layout raiz): ele intercepta qualquer elemento com `title`, move o texto para `data-tip` e exibe um balão no hover/foco de teclado. Basta usar `title="..."` — não crie tooltips próprios nem dependa do tooltip nativo.
- Foco visível via `:focus-visible` com `--ds-focus` e variantes para navegação e abertura.

## Invariantes e gotchas

- A navegação usa as superfícies escuras definidas em cada paleta.
- Os blocos de modo escuro explícito e do sistema usam os mesmos papéis semânticos.
- Estados combinam o par de cores com rótulo ou ícone para comunicar a intenção.

## Dependências

- [routing-and-shell.md](routing-and-shell.md) · [dashboard-shell.md](../capabilities/dashboard-shell.md)
