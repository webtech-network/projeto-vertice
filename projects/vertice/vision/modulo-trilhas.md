# Módulo Trilhas de aprendizagem — desejo do dono

> Fonte: especificação funcional colada pelo dono + respostas dele em 2026-12-01.
> **Trilhas entra na versão 1** (muda a decisão da reunião, que a tinha adiado).
> Nada aqui existe no código nem nas specs: o módulo é novo. O backlog anterior
> (`anterior/`) é só rascunho e nada dele foi implementado.

## Princípio mais importante: não há diferença entre professor e aluno

Na página de Trilhas **todo usuário é igual**. Não existe "trilha de professor" nem
"trilha de aluno". Qualquer pessoa pode:

- criar uma trilha **vinculada a uma disciplina/curso do Canvas** (e então a uma **turma**);
- ou criar uma trilha **de tema livre**;
- para **estudar sozinha** (desenvolvimento próprio) ou para **ensinar outras pessoas**.

Exemplos dados: um professor que quer um lugar para compartilhar mais material da sua
matéria; um aluno que domina a matéria e quer ajudar outros a criar projetos interessantes.
Ao entrar para criar, ser aluno ou professor não faz diferença.

## Conceito

Módulo de aprendizagem e execução guiada, estruturado de forma incremental para **construir
e finalizar um Projeto Final concreto**. Cada **step** é uma entrega evolutiva desse projeto.
Exemplo: trilha Backend + Banco de Dados, Projeto Final = aplicação web completa hospedada;
steps: (1) site estático, (2) backend, (3) integrar banco, (4) hospedar em produção.

O dono escolhe livremente o formato e a quantidade de materiais por step (vídeos, textos,
arquivos, exercícios, jogos educativos); a estrutura deve comportar volume grande
(ex.: 100 vídeos).

## Decisões do dono (2026-12-01)

| Tema | Decisão |
| --- | --- |
| Versão | **v1** |
| Onde vive | **Página própria** |
| Papéis | **Sem diferença** entre aluno e professor |
| Visibilidade | Trilhas **públicas e privadas** |
| Correção | O **dono da trilha escolhe**: automática por **módulo de IA**, automática por **quiz**, ou **manual** |
| IA | Usa as **chaves dos próprios usuários**. Pode **criar** quizzes, jogos e arquivos, **ajudar** a criar, ou **não fazer nada** (escolha do criador) |
| Vínculo com o Canvas | Trilha de disciplina fica **vinculada a uma turma do Canvas** |
| Vídeos e arquivos | O criador escolhe: **enviar** ou **linkar** |
| Divisão entre frentes | **Ainda não decidida** (Lourdes × Coração Eucarístico) |

## Fluxo de criação

**Etapa A — Briefing:** contexto (disciplina/turma ou tema livre); nome, capa e objetivo
geral; **definição do Projeto Final**; perguntas de enriquecimento (tecnologias/ferramentas,
nível prévio, formato de entrega, escopo) para contextualizar a IA; visibilidade (privada,
restrita a turma/grupo com editores eleitos para as entregas, ou pública).

**Etapa B — Estruturação com copiloto de IA (opcional, conforme escolha do criador):** a IA
propõe a sequência de steps; por step ajuda a redigir textos e instruções, roteiros e ideias
de vídeo, exercícios/questionários/desafios, dinâmicas e jogos educativos; o criador também
envia arquivos próprios. Edição manual total.

## Experiência de execução

- Cabeçalho/painel fixo com o **Projeto Final**, a etapa atual e a barra de progresso 0–100%.
- Steps em ordem, distinguindo concluídos, atual e futuros.
- Em cada step: consome os recursos e **submete a entrega parcial** (arquivos, links,
  campos de resposta) antes de salvar e avançar.

## Painéis

- **Minhas Trilhas:** cards (capa, título, Projeto Final, % de progresso) das criadas e em
  andamento.
- **Explorar / Catálogo:** trilhas públicas de assunto livre e trilhas oficiais das
  disciplinas; qualquer um pode iniciar.
- **Supervisão (criadores):** acompanhar avanço e entregas por step de participantes/grupos.

## O que já existe no Vértice e se relaciona (fato, das specs; Trilhas em si não existe)

- **IA:** integrações de IA multi-instância por provedor (OpenAI, Gemini, Claude, Z.ai,
  DeepSeek), chaves **write-only** no Vault (ADR-0006/0007), prompts personalizáveis. O
  desejo de "IA com as chaves dos próprios usuários" combina com o modelo atual, em que
  cada usuário cadastra as suas em `/perfil`.
- **Gerador de questões** (`/questoes`): gera JSON de questões (múltipla escolha, abertas,
  dissertativas) com IA. É a base mais próxima de "IA cria quizzes" e de correção por quiz.
- **Canvas:** turmas, grupos (conjuntos de grupos), alunos, atividades e rubricas, que
  suportam o vínculo de uma trilha de disciplina com uma turma.
- **Acompanhamento de alunos:** tabela de alunos, engajamento e nível de risco, que se
  parecem com a "Supervisão" desejada.
- **Mensagens e tarefas:** podem servir de apoio a avisos e entregas.
- **Ambientes (workspaces)** e **Projetos** (módulo em construção): ver
  `modulo-projetos-tarefas.md`.

## Resumo dos requisitos descritos pelo dono (para o Iago transformar em histórias)

- Criar trilha (briefing → copiloto de IA opcional → publicar).
- Editar steps livremente; anexar recursos por step (texto, vídeo enviado ou linkado,
  arquivo, exercício, jogo).
- Executar a trilha: ver Projeto Final fixo, steps ordenados, progresso 0–100%, submeter
  entrega parcial por step.
- Corrigir entregas (IA, quiz ou manual, à escolha do dono).
- Minhas Trilhas, Explorar e Supervisão.
- Trilhas públicas e privadas; vínculo opcional com turma do Canvas.

## Lacunas para o Iago (não são requisitos)

- Como o dashboard por widgets conversa com Trilhas (existe widget "Minhas trilhas"?).
- Relação com o módulo **Projetos**: o "Projeto Final" é um projeto de Projetos?
- Quem pode vincular uma trilha a um curso/turma do Canvas: **qualquer um**, ou só quem tem
  vínculo naquele curso/turma? (Sem diferença de papel não significa sem regra de acesso.)
  Cruza com as regras de permissão por curso do backlog rascunho.
- Trilha pública: moderação, denúncia, autoria, direito de copiar/iniciar, conteúdo impróprio.
- Correção por IA ou por quiz: quem arca com o custo (chave do usuário **dono** ou do
  **participante**)? O que acontece sem chave? Qual a regra de aprovação do step?
- Correção manual: quem corrige (só o dono, ou os "editores" eleitos)? Há nota ou só
  "aprovado/pendente"? Prazo, feedback, refazer entrega?
- Limites de volume por trilha, tamanho de arquivo e formatos de envio.
- Progresso: avança sozinho ao submeter, ou só após correção/validação?
- Jogos educativos e exercícios: tipos pré-definidos ou livres? O que o criador pode montar?
- Privacidade: o que o supervisor vê dos participantes; dados de menores/alunos (LGPD).
- Quem faz Trilhas: Lourdes, Coração Eucarístico ou ambos.
