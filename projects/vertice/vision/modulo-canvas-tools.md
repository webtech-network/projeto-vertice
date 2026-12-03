# Módulo Canvas Tools (cursos e toda integração com o Canvas)

> Estado: **entra na v1**. O backlog anterior (`anterior/`) é só **rascunho; nada dele foi
> implementado**. "O que já existe" vem das specs; "Desejo do dono" vem da reunião; as
> lacunas são perguntas, não requisitos.

## Papel do módulo

Concentra **tudo que se integra ao Canvas LMS**: cursos, páginas de curso, mensagens,
atividades, correção, importação de questões, avaliação por pares e engajamento de alunos.
Na reunião foi chamado "Canvas Tools (cursos)". O Canvas é a **fonte de verdade** de cursos,
alunos, atividades e mensagens; o Vértice só guarda cache. Cada **papel no Canvas** (aluno,
professor etc.) tem **widgets próprios** no dashboard.

## O que já existe (fato, das specs)

**Navegador de cursos** (`/courses`): favoritos por padrão; pendências; status;
coluna "Meu papel" (professor, tutor, designer, aluno, observador); filtro de papéis
multisseleção; bolinha de cor do workspace; contadores clicáveis (abrem a atividade mais
próxima ou a última mensagem).

**Página do curso** (`/courses/[id]`): abas **Anotações, Atividades, Mensagens, Alunos,
Arquivos**, com carregamento sob demanda. Atividades por prazo (as encerradas separadas);
Arquivos por data de envio, mais recente primeiro, com busca por nome.

**Atividades → ações:** importar questões; corrigir com rubrica; distribuir e consolidar
avaliação por pares.

**Importação de questões** (JSON → quiz clássico): validação em duas camadas (estrutural
bloqueia; schema só avisa), preview fiel em `iframe` sandbox, múltipla escolha e questões
abertas. Existe também um **CLI** de importação (token fixo do `.env`).

**Correção com rubrica:** envia avaliação de rubrica estruturada ao Canvas, por aluno ou em
lote (pula linhas sem critério).

**Avaliação por pares:** distribui só entre grupos diferentes, carga equilibrada, "refazer do
zero" com confirmação; consolida notas e comentários, com penalidades e envio por aluno.

**Engajamento do aluno:** tabela, gauges de situação, nível de risco relativo à turma
(sob demanda), histórico diário, análise com IA anonimizada.

**Mensagens:** caixa de entrada, resposta, arquivar, compose com destinatários, IA para
sugerir resposta e melhorar texto; tela `/mensagens` para professor e aluno.

**Pendências:** "a corrigir" (professor) e "a fazer" (aluno).

**Visão de aluno:** a master **não tem** uma visão de aluno completa. O que existe para
o aluno é só o que está abaixo.

Hoje na master, para o aluno: pendências "a fazer" (ADR-0022) e o dashboard com a lista de
pendências do aluno.

## Visão do aluno (desejo do dono, 2026-12-01)

O dono observou que **Canvas Tools hoje é todo voltado ao professor** e quer criar uma
**visão do aluno**, em dois níveis:

1. **Dashboard do aluno:** conjunto de **widgets do Canvas Tools voltado ao aluno** (hoje
   os widgets são do professor: correções pendentes, alunos, etc.). Ver
   `modulo-dashboard.md`.
2. **Visão do aluno dentro de um curso:** ao **clicar numa matéria específica**, o aluno vê
   **a visão de aluno daquele curso** (não a do professor). A visão é **por curso**: a mesma
   pessoa pode ser aluno em um curso e professor em outro.

Isso reforça o princípio de que cada **papel no Canvas** tem sua visão e seus widgets.

### Perguntas específicas da visão do aluno (a confirmar)

- O que o aluno precisa ver no dashboard: prazos, entregas pendentes, notas, mensagens,
  avisos, arquivos novos, progresso? (hoje só há pendências "a fazer" e prazos.)
- O que o aluno vê dentro do curso: quais abas (Atividades, Mensagens, Arquivos, Notas,
  Anotações…) e o que sai (correção, importação, pares, engajamento de turma).
- Notas e submissão: formato da nota, onde enviar entrega, comentários do professor.
- Quem tem os dois papéis (aluno e professor no mesmo curso): qual visão abre, e dá para
  alternar?
- O professor deve poder **ver como aluno** (o rascunho anterior propunha; nunca foi
  implementado)?
- Como a visão do aluno se liga a **Trilhas** (aluno também cria e faz trilhas) e a
  **Tarefas** (tarefa ligada a atividade do Canvas).

Limitações: New Quizzes não é importável; 401/403 do Canvas vira "vazio" (não distingue
curso sem arquivos de área oculta); "já encerradas" = prazo vencido, não "entregue".

## Desejo do dono (reunião)

- Canvas Tools é um dos módulos da v1 e tem **widgets por papel** no Dashboard.
- **Nova visão do aluno** (dashboard de widgets do aluno e visão do aluno por curso):
  ver a seção "Visão do aluno" abaixo.
- Continua cobrindo **páginas de curso, mensagens e todo tipo de integração com Canvas**.
- Trilhas de disciplina se ligam a uma **turma do Canvas** (ver `modulo-trilhas.md`).

## Lacunas (para o Iago perguntar)

- Quais melhorias novas o dono quer em Canvas Tools na v1, além do que já existe.
- Widgets de cada papel; como tratar tutor, designer, observador.
- Regras de permissão (o rascunho anterior citava o risco de o professor ser tratado como
  aluno quando o Canvas não informa o papel, e envio de mensagem coletiva exigindo turma e
  permissão). **Tudo isso é proposta de rascunho, nunca implementada.** Confirmar se vale.
- Quanto do rascunho anterior (visão de aluno, prévia do professor, favoritos independentes,
  limpeza de dados no logout) o dono ainda quer na v1.
- Quem faz Canvas Tools: Lourdes, Coração Eucarístico ou ambos (**não decidido**).
