# Fonte: módulo Projetos — conversa com ChatGPT e imagem do dono

> Fonte: link compartilhado pelo dono do produto (chatgpt.com/share/6b09d512…).
> Condensado em 2026-12-01. O próprio ChatGPT avisou: **a arquitetura real do Vértice
> não foi inspecionada**; a disposição dos widgets, o modelo de entidades e a fórmula de
> atenção são **hipóteses de produto para validar, não decisões**. Na conversa o produto
> aparece como "Vertex" — é o Vértice. O texto completo do prompt/spec vive num arquivo
> `Vertex-Project-Workspace.md` que **não está neste repositório**.

## Atualização (2026-12-01): visão desejada pelo dono

O dono do produto enviou a imagem do protótipo conceitual abaixo e disse: **"essa é a visão
que gostaria da page Projetos"**. Portanto a **estrutura de widgets desta página é o
desejo declarado do dono** (não mais só hipótese do ChatGPT). Continuam hipótese: o modelo
de dados, a fórmula de atenção, as integrações reais e o que entra na v1. A imagem usa
**dados fictícios** ("Representação conceitual").

Tela "Ambiente do projeto" (exemplo: projeto fictício **GRADER**, em Projetos /
Desenvolvimento), grade de 2 colunas, botão **Editar layout** no topo, busca e configurações
no cabeçalho. Widgets visíveis, cada um com menu "⋯":

| Widget | Conteúdo mostrado | Ação rápida |
| --- | --- | --- |
| Pessoas | contatos (nome, função), ícones de e-mail e conversa | + Associar contato |
| Documentos | arquivos/pastas e sua origem (Google Drive, OneDrive) | + Associar documento |
| Repositórios | repositório, branch principal, nº de issues abertas e de pull requests | — |
| Conversas e links | conversas (ex.: ChatGPT) e referências web | + Adicionar referência |
| Agenda | próximo compromisso (data, título, horário) | + Agendar reunião |
| Metas e indicadores | barras de progresso (ex.: protótipo 75%, validação 30%) | — |
| Tarefas | lista curta com estado (concluída/pendente) | Acessar gestão de tarefas |
| Atenção pessoal | meta semanal em anel (50%, "1 de 2 sessões"), cadeado (privado) | Registrar dedicação |

Observações: o widget "Atenção pessoal" tem um cadeado, sugerindo conteúdo só do próprio
usuário. Os widgets são móveis, redimensionáveis e recolhíveis (texto da imagem). Tema
escuro na imagem (aparência não é decisão).

## Conceito: "Ambiente do Projeto" (Project Workspace)

Evolução do Vértice: de ferramenta de organização de projetos e tarefas para uma
plataforma de **organização de contextos e execução de ações**. Não é um acompanhador de
tarefas; é uma **central de contexto e ação** que reduz o esforço de **alternar entre
projetos** (pessoais, profissionais, acadêmicos).

Mesa de trabalho digital com **widgets móveis, redimensionáveis e recolhíveis**,
personalizável por usuário e por projeto. Widgets imaginados (dados fictícios no protótipo):

- **Pessoas:** contatos ligados ao projeto, com papel (ex.: UX/Design, Desenvolvimento).
- **Documentos:** referências a arquivos no Google Drive/OneDrive.
- **Repositórios:** repositório, branch principal, issues abertas, pull requests.
- **Conversas e links:** conversas (ex.: ChatGPT) e referências web.
- **Agenda:** próximos compromissos/reuniões do projeto.
- **Metas e indicadores:** progresso (ex.: protótipo funcional 75%, validação 30%).
- **Tarefas:** atalho para a gestão de tarefas existente.
- **Atenção pessoal:** meta semanal (ex.: "1 de 2 sessões") e registro de dedicação —
  gamificação individual para gerir atenção e continuidade entre projetos.

## Pilares citados

Contextualização · Indexação (referências independentes de onde estão) · Acionabilidade
(agir direto sobre o recurso) · Personalização · Integração progressiva ·
Autorregulação (distribuir atenção entre iniciativas) · Colaboração (compartilhar
contextos, no futuro).

## Evolução proposta em 4 etapas

1. **Project Workspace** — dashboard modular, referências manuais, ações rápidas,
   persistência do layout.
2. **Connected Workspace** — integrações: Google Contacts, Drive, OneDrive, GitHub,
   calendários.
3. **Actionable Workspace** — operações externas autorizadas, sincronização,
   compartilhamento seletivo.
4. **Intelligent Workspace** — busca transversal entre projetos, refino dos indicadores,
   gestão da atenção.

## Observações para o Iago

- Projetos **começa do zero** (não existe no código hoje). Tarefas já existe e conversa com
  ele por link/atalho.
- Tudo acima é hipótese. Perguntar o que o dono realmente quer na v1, e o que é etapa 2+.
