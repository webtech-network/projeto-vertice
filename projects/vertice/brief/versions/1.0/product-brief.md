# Product Brief: Vértice

## 1. Cabeçalho

- **Produto:** Vértice
- **Versão:** 1.0
- **Data:** 2026-12-03
- **Status:** aprovado (confirmação explícita do dono do produto no chat, 2026-12-03)
- **Autores:** Iago (analista de requisitos), a partir de entrevista com o dono do produto
- **Versão anterior:** nenhuma

## 2. Overview

- **Problema:** hoje o Vértice é um protótipo sem usuários ativos, voltado ao professor. O aluno só vê pendências, o dashboard é estático e não há onde organizar projetos pessoais, estudar por trilhas guiadas ou compartilhar conhecimento dentro da mesma plataforma.
- **Para quem:** alunos e professores da PUC Minas, do Canvas em geral e qualquer aluno ou pessoa interessada em organizar e aprender (inclusive sem Canvas).
- **Proposta de valor:** um ambiente único, organizado em 4 módulos (Dashboard, Canvas Tools, Tarefas e Projetos, Trilhas), com um dashboard de widgets que cada pessoa monta do seu jeito, uma visão própria do aluno nos cursos do Canvas, projetos compartilháveis e trilhas de aprendizagem criadas por qualquer usuário.
- **Contexto do negócio:** produto desenvolvido por duas frentes de alunos (campus Lourdes e campus Coração Eucarístico, da PUC Minas), lideradas por mentores, com o professor Rommeu como professor responsável pelo projeto. Meta de ter a v1 pronta em fevereiro de 2027, trabalhando durante as férias. Comunidades e Patrocinadores ficam de lado.

## 3. Processo de negócio

### 3.1 Processo atual
1. O professor entra no Vértice (login Google, GitHub, Canvas ou passkey), conecta o Canvas (opcional) e vê um dashboard estático voltado a ele.
2. O professor organiza tarefas (Kanban, Eisenhower, Tabela) e projetos básicos que apenas agrupam tarefas, dentro de ambientes.
3. O professor consulta cursos, corrige com rubrica, importa questões, gerencia avaliação por pares, acompanha engajamento e troca mensagens, usando a IA com a chave dele.
4. O aluno vê pendências "a fazer" e pouco mais; não existe visão de aluno por curso.
5. Não existem trilhas, projetos compartilhados nem escolha de widgets.
- **Exceções/gargalos:** New Quizzes não é importável; falha de permissão do Canvas aparece como "vazio"; dados do navegador permanecem após o logout; a visão de aluno existe só em parte (rascunho de código ainda não integrado).

### 3.2 Processo desejado
1. A pessoa entra e vê um **dashboard padrão** com widgets de todos os módulos; escolhe quais widgets mostrar, onde ficam e o tamanho; o layout é salvo por usuário a cada mudança. *(Exceção: widget sem dado para a pessoa aparece vazio.)*
2. **Canvas Tools:** ao clicar num curso, a pessoa vê a visão do papel que tem ali. O **aluno** vê as atividades com nota, soma das notas (B/C), entrega a atividade, comenta, e envia mensagem a professores e colegas permitidos. O **professor** mantém as ferramentas atuais e ganha widgets e publicação de atividades. *(Decisões: nota escondida não entra na soma; quizzes, discussões e ferramentas externas vão ao Canvas; quem acumula papéis fica na visão de professor.)*
3. **Tarefas e Projetos:** tarefas podem ter prazo, ocupar vários dias, ligar-se a atividades do Canvas e aparecem no calendário do dashboard junto com as atividades do Canvas. **Projetos** são compartilháveis; cada um tem um ambiente de 8 widgets; o administrador controla pessoas, metas e permissões; qualquer membro adiciona itens e agenda reuniões.
4. **Trilhas:** qualquer pessoa cria uma trilha (com copiloto de IA opcional, sempre com revisão), define como cada step é entregue e corrigido, publica como pública, privada ou vinculada a uma turma do Canvas. Participantes avançam step a step; o dono corrige ou o sistema corrige (quiz/IA).
   - *Decisão:* IA pendente não trava o participante; a trilha só conclui com o Projeto Final aprovado.
   - *Exceções:* reprovação (refaz sem limite), falta de chave ou crédito de IA (correção aguarda e avisa), link vazado (cancelar/remover/banir), conteúdo impróprio (denúncia).
5. Ao sair da conta, os dados guardados no navegador são apagados.

## 4. Goals e Non-Goals

### Goals
- GOAL-001: oferecer um ambiente único, organizado por módulos e com dashboard de widgets personalizável, para alunos e professores.
- GOAL-002: dar ao aluno uma visão própria nos cursos do Canvas (notas, entregas, comentários, mensagens) e manter e ampliar as ferramentas do professor.
- GOAL-003: permitir que qualquer pessoa organize o que faz (tarefas e projetos compartilhados) e estude ou ensine por trilhas, com ou sem Canvas.

### Non-Goals
- Comunidades e Patrocinadores (adiados; sem detalhamento nem prazo).
- Jogos educativos nas trilhas.
- Acessibilidade avançada (uso só por teclado e leitor de tela).
- Entregar dentro do Vértice quizzes, discussões e ferramentas externas do Canvas (vão para o Canvas). O quiz de múltipla escolha das **trilhas** continua dentro do Vértice.
- Envio de vídeo para o Vértice nas **trilhas** (só por link). Na entrega de atividade do Canvas, o Vértice não grava áudio nem vídeo: envia o arquivo de mídia já gravado.

## 5. Atores

- ACT-001 — **Aluno**: acompanha cursos do Canvas, nota, entrega, comenta, envia mensagens, usa dashboard, tarefas, projetos e trilhas.
- ACT-002 — **Professor**: atua nos cursos em que é professor (corrige, publica atividades, mensagens), usa dashboard, tarefas, projetos e trilhas.
- ACT-003 — **Usuário sem Canvas**: qualquer interessado que usa dashboard, tarefas, projetos e trilhas sem conectar o Canvas.
- ACT-004 — **Criador de trilha**: qualquer usuário que cria trilha; define steps, entregas, correção e acesso; corrige e supervisiona.
- ACT-005 — **Participante de trilha**: quem cursa uma trilha, entrega steps e avança.
- ACT-006 — **Administrador do projeto**: quem criou o projeto ou recebeu permissão dele; controla pessoas, metas, meta semanal, permissões e exclusão.
- ACT-007 — **Membro do projeto**: pessoa associada ao projeto; vê tudo, adiciona itens e agenda reuniões; não altera o que tem cadeado.
- ACT-008 — **Moderador**: quem analisa denúncias de trilhas públicas (quem exerce esse papel está em aberto, Q-006).

Sistemas externos (não são atores): Canvas, Google (Agenda, Drive, contatos), GitHub, OneDrive, provedores de IA (com a chave de cada usuário) e YouTube (apenas como link de vídeo). Tutor, designer e observador do Canvas estão fora até a resposta de Q-005.

## 6. Casos de uso

### UC-001: Montar e usar o dashboard
- **Ator(es):** ACT-001, ACT-002, ACT-003
- **Fluxo principal:** (1) a pessoa abre o Vértice; (2) vê o dashboard padrão; (3) escolhe quais widgets aparecem, move e redimensiona; (4) o layout é salvo a cada mudança; (5) ao voltar, vê o próprio layout.
- **Fluxos alternativos:** abre em outro dispositivo e vê o mesmo layout.
- **Exceções:** widget sem dado (por exemplo "correções pendentes" para quem só é aluno) aparece vazio; falha ao carregar um widget afeta só aquele widget.

### UC-002: Entrar na visão do aluno de um curso
- **Ator(es):** ACT-001
- **Fluxo principal:** (1) a pessoa clica num curso; (2) se é aluna e não é professora, tutora nem designer ali, abre a visão do aluno; (3) vê Atividades sem as ações de professor.
- **Fluxos alternativos:** a mesma pessoa é professora em outro curso e vê a visão de professor nele.
- **Exceções:** quem acumula papéis no mesmo curso abre a visão de professor; Canvas sem informar o papel da pessoa no curso (Q-024); observador e demais papéis do Canvas (Q-005).

### UC-003: Consultar notas e somas no curso
- **Ator(es):** ACT-001
- **Fluxo principal:** (1) abre a aba Atividades do curso; (2) vê no topo a soma, alternável entre B (sobre o já avaliado) e C (sobre o total do semestre); (3) vê abaixo as atividades já feitas e depois as que ainda serão aplicadas, cada uma com nota.
- **Fluxos alternativos:** nota "Dispensado" ou traço quando não há nota.
- **Exceções:** nota escondida pelo professor não entra na soma e o valor não aparece; o aluno vê que entregou.

### UC-004: Entregar uma atividade pelo Vértice
- **Ator(es):** ACT-001
- **Fluxo principal:** (1) escolhe a atividade; (2) usa "entregar atividade"; (3) envia arquivo, texto, link ou arquivo de mídia já gravado; (4) a entrega vai ao Canvas.
- **Fluxos alternativos:** usa "ir para a atividade" e entrega no Canvas.
- **Exceções:** atividade de quiz, discussão ou ferramenta externa só tem o caminho "ir para a atividade"; Canvas recusa a entrega (mensagem ao aluno; detalhes em Q-010).

### UC-005: Comentar uma atividade
- **Ator(es):** ACT-001
- **Fluxo principal:** (1) abre a atividade; (2) escreve um comentário no Vértice; (3) o comentário vai ao Canvas.
- **Fluxos alternativos:** usa "ir para comentários" e comenta no Canvas.
- **Exceções:** falha do Canvas (mensagem ao aluno).

### UC-006: Enviar mensagem a professores e colegas
- **Ator(es):** ACT-001, ACT-002
- **Fluxo principal (aluno):** (1) abre o compose ou usa a ação Mensagem de uma atividade; (2) seleciona destinatários (grupos Professores e Colegas, só os permitidos); (3) clica em Enviar.
- **Fluxos alternativos:** pela ação Mensagem, o assunto vem com o nome da atividade e os professores já selecionados; o professor continua enviando mensagem em massa à turma.
- **Exceções:** destinatário não permitido é recusado pelo servidor; nada é enviado sem clicar em Enviar.

### UC-007: Publicar uma atividade
- **Ator(es):** ACT-002
- **Fluxo principal:** (1) vê no widget as atividades não publicadas; (2) clica em Publicar; (3) confirma (nome da atividade e curso); (4) a atividade é publicada no Canvas.
- **Fluxos alternativos:** clica na atividade e abre o Canvas.
- **Exceções:** quem não é professor do curso não publica; Canvas recusa (mensagem; Q-010).

### UC-008: Planejar tarefas no calendário do dashboard
- **Ator(es):** ACT-001, ACT-002, ACT-003
- **Fluxo principal:** (1) vê o calendário mensal ou semanal com tarefas do Vértice e atividades do Canvas "(Canvas)"; (2) clica num dia; (3) abre o painel do dia ao lado (abaixo na semana); (4) usa Adicionar tarefa; (5) marca a tarefa para vários dias, com especificação por dia; (6) conclui um dia.
- **Fluxos alternativos:** liga a tarefa a uma atividade do Canvas.
- **Exceções:** concluir um dia não conclui os outros; mover o cartão no Kanban não altera os dias; tarefa concluída aparece riscada.

### UC-009: Criar e usar um projeto
- **Ator(es):** ACT-001, ACT-002, ACT-003, ACT-006
- **Fluxo principal:** (1) abre Projetos e vê os cartões; (2) cria um projeto; (3) entra no ambiente com os 8 widgets; (4) adiciona itens; (5) organiza o próprio layout.
- **Fluxos alternativos:** agrupa projetos e cursos em ambientes; as tarefas do projeto antigo passam ao novo.
- **Exceções:** widget sem conteúdo aparece vazio com opção de criar; falha de conexão externa afeta só o widget.

### UC-010: Compartilhar o projeto e gerir membros
- **Ator(es):** ACT-006, ACT-007
- **Fluxo principal:** (1) o administrador associa uma pessoa; (2) o projeto aparece na lista de projetos dela; (3) ela vê tudo e adiciona itens.
- **Fluxos alternativos:** o administrador dá permissão a outra pessoa; remove membros; exclui ou arquiva o projeto.
- **Exceções:** membro não altera o que tem cadeado.

### UC-011: Agendar reunião no projeto
- **Ator(es):** ACT-007, ACT-006
- **Fluxo principal:** (1) escolhe "Agendar reunião"; (2) define data e **escolhe os participantes**; (3) o evento entra direto no Google Agenda dos participantes, no widget Agenda do projeto, e cria uma tarefa em TODO no Kanban e no calendário do Vértice deles.
- **Fluxos alternativos:** nenhum.
- **Exceções:** só os escolhidos veem o evento; participante sem Google conectado (Q-017).

### UC-012: Acompanhar metas e atenção do projeto
- **Ator(es):** ACT-006, ACT-007
- **Fluxo principal:** (1) vê as metas com barra e prazo; (2) o administrador cria metas e digita o progresso; (3) vê o anel de sessões da semana, que fecha em 100% com "concluído".
- **Fluxos alternativos:** metas vindas de trilha atualizam sozinhas.
- **Exceções:** membro não edita metas nem a meta semanal.

### UC-013: Criar uma trilha
- **Ator(es):** ACT-004
- **Fluxo principal:** (1) faz o briefing (contexto, nome, capa, objetivo, Projeto Final, visibilidade); (2) monta os steps à mão ou pede proposta à IA; (3) revisa e aceita cada item; (4) define, por step, o tipo de entrega e de correção; (5) publica.
- **Fluxos alternativos:** vincula a uma turma do Canvas; recebe o selo de professor se for professor do curso.
- **Exceções:** sem chave de IA não há recursos de IA; vídeo só por link.

### UC-014: Cursar uma trilha e entregar steps
- **Ator(es):** ACT-005
- **Fluxo principal:** (1) inicia a trilha; (2) vê Projeto Final e barra de progresso; (3) entrega o step; (4) fica "aguardando correção" até aprovar; (5) segue ao próximo.
- **Fluxos alternativos:** refaz e reenvia quantas vezes quiser; cria um projeto da trilha.
- **Exceções:** parte corrigida por IA pendente não trava o avanço; a trilha só conclui com o Projeto Final aprovado.

### UC-015: Corrigir entregas de uma trilha
- **Ator(es):** ACT-004
- **Fluxo principal:** (1) vê o número de correções pendentes; (2) clica e vai à tela de correção; (3) aprova ou reprova.
- **Fluxos alternativos:** step de quiz corrige sozinho; step de IA corrige sozinho com a chave de quem o dono escolheu.
- **Exceções:** falta de chave ou crédito mantém a correção aguardando e avisa.

### UC-016: Controlar o acesso por links
- **Ator(es):** ACT-004
- **Fluxo principal:** (1) gera link convite ou link com pedido de acesso; (2) escolhe a validade; (3) vê quem entrou; (4) cancela o link se quiser.
- **Fluxos alternativos:** aprova ou recusa pedidos de acesso; remove ou bane pessoas.
- **Exceções:** removido mantém o progresso guardado; banido perde tudo e não entra até ser desbanido.

### UC-017: Explorar o catálogo e iniciar uma trilha
- **Ator(es):** ACT-005, ACT-003
- **Fluxo principal:** (1) busca por nome; (2) usa filtros e destaques; (3) abre uma trilha pública e inicia.
- **Fluxos alternativos:** abre trilha por link; vê "Minhas Trilhas".
- **Exceções:** trilha privada ou de turma não aparece sem acesso.

### UC-018: Supervisionar os participantes
- **Ator(es):** ACT-004
- **Fluxo principal:** (1) abre Supervisão; (2) vê, por participante, step atual, progresso, entregas, tentativas e reprovações e último acesso.
- **Fluxos alternativos:** abre a entrega para corrigir.
- **Exceções:** não vê dados pessoais além do nome (participante sabe que é visto).

### UC-019: Denunciar uma trilha pública
- **Ator(es):** ACT-005, ACT-008
- **Fluxo principal:** (1) o usuário denuncia a trilha; (2) o moderador analisa.
- **Fluxos alternativos:** nenhum definido.
- **Exceções:** quem analisa e o que acontece com a trilha estão em aberto (Q-006).

### UC-020: Criar um projeto a partir de uma trilha
- **Ator(es):** ACT-005, ACT-006
- **Fluxo principal:** (1) ao iniciar a trilha usa "criar projeto desta trilha"; (2) os steps viram metas; (3) o progresso da trilha atualiza as metas sozinho.
- **Fluxos alternativos:** não criar projeto (opcional).
- **Exceções:** metas vindas da trilha e prazo (Q-012).

### UC-021: Sair da conta com limpeza
- **Ator(es):** ACT-001, ACT-002, ACT-003
- **Fluxo principal:** (1) a pessoa sai; (2) os dados guardados no navegador são apagados.
- **Fluxos alternativos:** nenhum.
- **Exceções:** uso sem internet depende de Q-001.

## 7. User Stories

### US-001: Montar meu dashboard
- Como usuário, quero escolher quais widgets aparecem, onde ficam e o tamanho, para ver o que importa para mim.
- **Caso de uso:** UC-001
- **Critérios de aceitação:**
  - [ ] Na primeira abertura aparece um dashboard padrão com widgets de todos os módulos, igual para todos.
  - [ ] Posso ligar e desligar, mover e redimensionar cada widget.
  - [ ] Cada mudança é salva sozinha; ao recarregar ou abrir em outro dispositivo, vejo o mesmo layout.
  - [ ] Widgets de professor e de aluno convivem na mesma tela.

### US-002: Ver meus widgets de aluno
- Como aluno, quero widgets de notas, entregas e mensagens, para saber o que está pendente.
- **Caso de uso:** UC-001
- **Critérios de aceitação:**
  - [ ] Há widgets de notas recentes, próximas entregas, mensagens não lidas e mensagens sem resposta.
  - [ ] Sem dados, o widget aparece vazio, sem erro.
  - [ ] Há widgets de disciplinas mais acessadas e de disciplinas com mais tempo de atividade (tempo registrado no Canvas).

### US-003: Ver meus widgets de professor
- Como professor, quero ver correções pendentes, atividades sem nota e atividades não publicadas, para agir rápido.
- **Caso de uso:** UC-001
- **Critérios de aceitação:**
  - [ ] Há widgets de correções pendentes, atividades sem nota lançada e atividades não publicadas.
  - [ ] Clicar numa atividade abre o Canvas.
  - [ ] Há um widget de matérias com mais atividade em horas.

### US-004: Ver o calendário no dashboard
- Como usuário, quero um calendário com minhas tarefas e atividades do Canvas, para planejar meus dias.
- **Caso de uso:** UC-008
- **Critérios de aceitação:**
  - [ ] Alterno entre visão mensal e semanal; na semanal o painel do dia fica abaixo.
  - [ ] Cada tarefa tem uma bolinha da sua cor; atividades do Canvas levam "(Canvas)" na frente.
  - [ ] Tarefas concluídas aparecem riscadas.
  - [ ] Clicar num dia abre o painel do dia com o botão Adicionar tarefa.

### US-005: Planejar uma tarefa em vários dias
- Como usuário, quero marcar uma tarefa para vários dias, para estudar ou trabalhar um pouco a cada dia.
- **Caso de uso:** UC-008
- **Critérios de aceitação:**
  - [ ] Qualquer tarefa pode ocupar vários dias, com especificação própria em cada dia.
  - [ ] Concluir um dia não conclui os outros.
  - [ ] A tarefa é um único cartão no Kanban, movido só por mim.

### US-006: Ligar tarefa a atividade do Canvas
- Como usuário, quero ligar uma tarefa a uma atividade do Canvas, para planejar o estudo até o prazo.
- **Caso de uso:** UC-008
- **Critérios de aceitação:**
  - [ ] A tarefa mostra a atividade ligada.
  - [ ] A tarefa pode aparecer em vários dias até a atividade.

### US-007: Entrar na visão do aluno
- Como aluno, quero uma visão do curso voltada a mim, para não ver funções de professor.
- **Caso de uso:** UC-002
- **Critérios de aceitação:**
  - [ ] Quem é aluno e não é professor, tutor nem designer no curso abre a visão do aluno.
  - [ ] Quem acumula papéis no curso abre a visão de professor.
  - [ ] Na visão do aluno somem pendências e ações de correção, importação e pares.

### US-008: Ver notas e somas
- Como aluno, quero ver minhas notas e a soma, para saber como estou na disciplina.
- **Caso de uso:** UC-003
- **Critérios de aceitação:**
  - [ ] Cada atividade mostra nota/pontos possíveis, "Dispensado" ou traço, truncada em até 2 casas (65,1666… vira 65,16).
  - [ ] Alterno a soma entre B e C no topo da aba.
  - [ ] Atividades já feitas e as que ainda serão aplicadas aparecem em blocos separados.
  - [ ] Nota escondida não entra na soma e mostra só que foi entregue.

### US-009: Entregar a atividade
- Como aluno, quero entregar pelo Vértice, para não trocar de sistema.
- **Caso de uso:** UC-004
- **Critérios de aceitação:**
  - [ ] Entrego arquivo, texto, link ou arquivo de mídia já gravado, e a entrega aparece no Canvas.
  - [ ] Em quiz, discussão ou ferramenta externa só existe o botão "ir para a atividade".
  - [ ] Posso sempre escolher "ir para a atividade" no Canvas.

### US-010: Comentar a atividade
- Como aluno, quero comentar a atividade, para tirar dúvidas.
- **Caso de uso:** UC-005
- **Critérios de aceitação:**
  - [ ] Comento pelo Vértice e o comentário aparece no Canvas.
  - [ ] "Ir para comentários" abre os comentários no Canvas.

### US-011: Mandar mensagem a professores e colegas
- Como aluno, quero escolher destinatários permitidos, para falar com quem posso.
- **Caso de uso:** UC-006
- **Critérios de aceitação:**
  - [ ] O compose agrupa Professores e Colegas, com busca e seleção múltipla, sem me listar.
  - [ ] Pela ação Mensagem, o assunto traz o nome da atividade e os professores já selecionados.
  - [ ] Nada é enviado sem clicar em Enviar.
  - [ ] Destinatário não permitido é recusado.
  - [ ] Há um widget de mensagem rápida no dashboard para enviar uma mensagem sem abrir a caixa de entrada.

### US-012: Publicar uma atividade
- Como professor, quero publicar atividades pelo dashboard, para liberá-las aos alunos.
- **Caso de uso:** UC-007
- **Critérios de aceitação:**
  - [ ] O botão Publicar pede confirmação com nome da atividade e curso.
  - [ ] Só o professor do curso consegue publicar.

### US-013: Criar e organizar projetos
- Como usuário, quero criar projetos de qualquer tipo, para organizar o que faço.
- **Caso de uso:** UC-009
- **Critérios de aceitação:**
  - [ ] A página Projetos mostra um cartão por projeto e abre o ambiente com os 8 widgets.
  - [ ] As tarefas do projeto antigo passam ao novo.
  - [ ] Os ambientes continuam agrupando projetos e cursos.
  - [ ] O dashboard tem um widget com os 3 projetos de mais movimentação e "ver mais".

### US-014: Usar os widgets do projeto
- Como membro, quero ver pessoas, documentos, repositórios, links, agenda, metas, tarefas e atenção, para ter o contexto do projeto num lugar.
- **Caso de uso:** UC-009
- **Critérios de aceitação:**
  - [ ] Repositórios usa GitHub; Documentos usa Google Drive e OneDrive; Pessoas usa usuários do Vértice ou contatos do Google.
  - [ ] Conversas e links guarda endereço e título e abre em outra aba.
  - [ ] O widget Tarefas lista as tarefas do projeto e dá acesso à gestão de tarefas.
  - [ ] Widget sem conteúdo aparece vazio com opção de adicionar.
  - [ ] Meu layout do projeto é só meu.

### US-015: Compartilhar o projeto
- Como administrador, quero associar pessoas e controlar permissões, para trabalhar em grupo.
- **Caso de uso:** UC-010
- **Critérios de aceitação:**
  - [ ] Ao associar, o projeto aparece na lista da pessoa.
  - [ ] Só o administrador associa/remove pessoas, define a meta semanal, edita metas, dá permissões e exclui o projeto.
  - [ ] O membro vê tudo e adiciona itens, mas não altera o que tem cadeado.

### US-016: Agendar reunião
- Como membro, quero agendar uma reunião para participantes escolhidos, para alinhar o trabalho.
- **Caso de uso:** UC-011
- **Critérios de aceitação:**
  - [ ] Escolho quem participa; só eles veem o evento.
  - [ ] O evento entra direto no Google Agenda, no widget Agenda e como tarefa TODO no Kanban e no calendário deles.

### US-017: Acompanhar metas
- Como membro, quero ver metas e a atenção do projeto, para saber o andamento.
- **Caso de uso:** UC-012
- **Critérios de aceitação:**
  - [ ] Cada meta tem prazo e progresso digitado pelo administrador.
  - [ ] O anel mostra as sessões da semana e fecha em 100% com box "concluído".

### US-018: Criar uma trilha
- Como criador, quero montar uma trilha com ou sem IA, para ensinar ou estudar.
- **Caso de uso:** UC-013
- **Critérios de aceitação:**
  - [ ] Faço briefing com Projeto Final e escolho visibilidade, com vínculo opcional a turma do Canvas.
  - [ ] A IA propõe steps, textos, roteiros de vídeo e quizzes, e só entram na trilha após eu aceitar.
  - [ ] Envio documentos e imagens; vídeo só por link.
  - [ ] Defino por step o tipo de entrega (arquivo, link, texto, quiz) e de correção.
  - [ ] Se sou professor do curso vinculado, a trilha mostra o selo.

### US-019: Corrigir entregas
- Como criador, quero corrigir de forma automática ou manual, para dar retorno.
- **Caso de uso:** UC-015
- **Critérios de aceitação:**
  - [ ] Quiz de múltipla escolha corrige pelo gabarito sem IA; entrega de arquivo é corrigida por mim.
  - [ ] Na correção por IA escolho pagar com minha chave ou deixar com a do participante.
  - [ ] Sem chave ou crédito a correção aguarda e o sistema avisa.
  - [ ] Vejo o número de correções pendentes e clico para corrigir.

### US-020: Cursar uma trilha
- Como participante, quero entregar steps e avançar, para concluir o Projeto Final.
- **Caso de uso:** UC-014
- **Critérios de aceitação:**
  - [ ] Vejo Projeto Final, step atual e barra de progresso 0–100%.
  - [ ] O step conta quando aprovado; reprovado, refaço sem limite.
  - [ ] Só avanço após concluir o step atual.
  - [ ] Parte corrigida por IA pendente não impede o avanço; a trilha só conclui com o Projeto Final aprovado.

### US-021: Controlar o acesso
- Como criador, quero convidar por link e retirar pessoas, para manter o controle.
- **Caso de uso:** UC-016
- **Critérios de aceitação:**
  - [ ] Gero link convite (entra direto) ou link com pedido de acesso (eu aprovo).
  - [ ] Escolho a validade, cancelo o link e vejo quem entrou.
  - [ ] Removo (progresso guardado) ou baneço (perde tudo até ser desbanido).

### US-022: Explorar trilhas
- Como usuário, quero buscar trilhas públicas, para estudar algo que me interessa.
- **Caso de uso:** UC-017
- **Critérios de aceitação:**
  - [ ] Busco por nome e acho qualquer trilha pública.
  - [ ] Uso filtros e vejo destaques.
  - [ ] "Minhas Trilhas" lista as que criei e as que cursa, com progresso.

### US-023: Supervisionar participantes
- Como criador, quero acompanhar o avanço, para ajudar quem trava.
- **Caso de uso:** UC-018
- **Critérios de aceitação:**
  - [ ] Vejo step atual, progresso, entregas, tentativas e reprovações e último acesso.
  - [ ] O participante é avisado de que sou eu quem vê.

### US-024: Denunciar trilha
- Como usuário, quero denunciar conteúdo impróprio, para proteger a comunidade.
- **Caso de uso:** UC-019
- **Critérios de aceitação:**
  - [ ] Posso denunciar uma trilha pública e a denúncia fica registrada para análise (quem analisa: Q-006).

### US-025: Criar projeto de uma trilha
- Como participante, quero um projeto para o Projeto Final, para organizá-lo.
- **Caso de uso:** UC-020
- **Critérios de aceitação:**
  - [ ] Ao iniciar a trilha vejo o botão "criar projeto desta trilha"; não é automático.
  - [ ] Os steps viram metas e o progresso da trilha atualiza a barra sozinho.

### US-026: Sair da conta com segurança
- Como usuário, quero que meus dados sumam do navegador ao sair, para proteger minha privacidade.
- **Caso de uso:** UC-021
- **Critérios de aceitação:**
  - [ ] Após o logout, nenhum dado meu (cursos, notas, mensagens) permanece no navegador.

### US-027: Ver minhas trilhas no dashboard
- Como usuário, quero um widget de trilhas, para acompanhar o que curso e o que corrijo.
- **Caso de uso:** UC-001
- **Critérios de aceitação:**
  - [ ] Nas trilhas que curso aparece a barra de progresso.
  - [ ] Nas trilhas que criei aparece o número de correções pendentes; clicar leva à tela de correção.

## 8. Requisitos funcionais

**Dashboard e calendário**
- RF-001: O sistema deve ter como página inicial um dashboard composto de widgets. (UC-001 / US-001)
- RF-002: O sistema deve oferecer a todos os usuários o catálogo de widgets de todos os módulos, sem distinção de papel. (UC-001 / US-001)
- RF-003: O sistema deve permitir escolher quais widgets aparecem, a posição e o tamanho. (UC-001 / US-001)
- RF-004: O sistema deve salvar o layout a cada mudança, por usuário. (UC-001 / US-001)
- RF-005: O sistema deve exibir um dashboard padrão, igual para todos, na primeira abertura. (UC-001 / US-001)
- RF-006: O sistema deve oferecer widgets de notas recentes e próximas entregas. (UC-001 / US-002)
- RF-007: O sistema deve oferecer widgets de mensagens não lidas e de mensagens sem resposta. (UC-001, UC-006 / US-002)
- RF-008: O sistema deve oferecer um widget de mensagem rápida. (UC-006 / US-011)
- RF-009: O sistema deve oferecer widgets de disciplinas mais acessadas (fonte em Q-033), disciplinas com mais tempo de atividade (aluno) e matérias com mais atividade em horas (professor), usando o tempo de atividade registrado no Canvas. (UC-001 / US-002, US-003)
- RF-010: O sistema deve oferecer widgets de correções pendentes e de atividades sem nota lançada. (UC-001 / US-003)
- RF-011: O sistema deve oferecer um widget de atividades não publicadas, que abre o Canvas ao clicar e tem o botão Publicar. (UC-001, UC-007 / US-003, US-012)
- RF-012: O sistema deve exibir no dashboard um calendário mensal e semanal com tarefas do Vértice e atividades do Canvas marcadas com "(Canvas)", bolinha da cor da tarefa e tarefas concluídas riscadas. (UC-008 / US-004)
- RF-013: O sistema deve abrir, ao clicar num dia, o painel do dia com o botão Adicionar tarefa (ao lado no mês, abaixo na semana). (UC-008 / US-004)
- RF-014: O sistema deve permitir ligar uma tarefa a uma atividade do Canvas. (UC-008 / US-006)
- RF-015: O sistema deve permitir que qualquer tarefa ocupe vários dias, com especificação e conclusão por dia. (UC-008 / US-005)
- RF-016: O sistema deve manter a tarefa de vários dias como um único cartão cujo status é movido só pelo usuário. (UC-008 / US-005)
- RF-017: O sistema deve oferecer um widget com os 3 projetos de mais movimentação (do usuário e de outras pessoas) e um botão "ver mais" para Projetos. (UC-009 / US-013)
- RF-018: O sistema deve oferecer o widget Minhas trilhas, com barra de progresso nas trilhas cursadas e número de correções pendentes nas trilhas criadas. (UC-001, UC-015 / US-027)

**Canvas Tools**
- RF-019: O sistema deve abrir a visão do aluno num curso quando a pessoa é aluna e não é professora, tutora nem designer nele, e a de professor se acumula papéis (o caso do observador depende de Q-005). (UC-002 / US-007)
- RF-020: O sistema deve mostrar em Atividades a nota como nota/pontos, "Dispensado" ou traço, truncada em até 2 casas. (UC-003 / US-008)
- RF-021: O sistema deve mostrar no topo de Atividades a soma das notas, alternável entre B (sobre as atividades já entregues) e C (sobre o total do semestre), e separar atividades já feitas das ainda por aplicar. (UC-003 / US-008)
- RF-022: O sistema não deve incluir na soma nem exibir o valor de nota escondida pelo professor, mostrando apenas que foi entregue. (UC-003 / US-008)
- RF-023: O sistema deve ocultar do aluno pendências e ações de professor (correção, importação, pares). (UC-002 / US-007)
- RF-024: O sistema deve permitir ao aluno entregar atividade de arquivo, texto, link ou arquivo de mídia já gravado, enviando ao Canvas. (UC-004 / US-009)
- RF-025: O sistema deve oferecer "ir para a atividade" no Canvas em toda atividade e como único caminho em quiz, discussão e ferramenta externa. (UC-004 / US-009)
- RF-026: O sistema deve permitir comentar a atividade pelo Vértice e oferecer "ir para comentários" no Canvas. (UC-005 / US-010)
- RF-027: O sistema deve permitir ao aluno escolher vários destinatários permitidos (Professores e Colegas) e recusar no servidor os não permitidos. (UC-006 / US-011)
- RF-028: O sistema deve pré-preencher o compose pela ação Mensagem e não enviar nada sem clicar em Enviar. (UC-006 / US-011)
- RF-029: O sistema deve permitir publicar atividade só ao professor do curso, após confirmação. (UC-007 / US-012)

**Tarefas e Projetos**
- RF-030: O sistema deve substituir o projeto atual pelo novo Projeto e levar as tarefas existentes para ele. (UC-009 / US-013)
- RF-031: O sistema deve listar projetos em cartões e abrir o ambiente do projeto ao clicar. (UC-009 / US-013)
- RF-032: O sistema deve exibir no ambiente 8 widgets padrão (Pessoas, Documentos, Repositórios, Conversas e links, Agenda, Metas e indicadores, Tarefas, Atenção pessoal), vazios quando sem conteúdo e com opção de adicionar. (UC-009 / US-014)
- RF-033: O sistema deve integrar Repositórios ao GitHub, Documentos ao Google Drive e OneDrive e Pessoas a usuários do Vértice ou contatos do Google. (UC-009 / US-014)
- RF-034: O sistema deve guardar em Conversas e links só o endereço e o título e abrir em outra aba. (UC-009 / US-014)
- RF-035: O sistema deve integrar a Agenda ao Google Agenda e à agenda do Vértice e permitir agendar reunião para participantes escolhidos, criando também tarefa TODO no Kanban e calendário deles. (UC-011 / US-016)
- RF-036: O sistema deve exibir metas com prazo e progresso digitado pelo administrador. (UC-012 / US-017)
- RF-037: O sistema deve exibir a atenção do projeto como meta semanal de sessões, com anel que fecha em 100% e box "concluído". (UC-012 / US-017)
- RF-038: O sistema deve exibir no ambiente um widget de tarefas do projeto com acesso à gestão de tarefas. (UC-009 / US-014)
- RF-039: O sistema deve permitir a cada pessoa escolher widgets, posição e tamanho do ambiente, só para si. (UC-009 / US-014)
- RF-040: O sistema deve exibir o projeto na lista da pessoa associada. (UC-010 / US-015)
- RF-041: O sistema deve reservar ao administrador associar/remover pessoas, definir a meta semanal, editar metas, dar permissões e excluir ou arquivar o projeto, e permitir ao membro ver tudo e adicionar itens. (UC-010 / US-015)
- RF-042: O sistema deve manter os ambientes agrupando projetos e cursos e filtrando a tela. (UC-009 / US-013)

**Trilhas**
- RF-043: O sistema deve permitir criar trilha com briefing, Projeto Final, visibilidade e vínculo opcional a turma do Canvas. (UC-013 / US-018)
- RF-044: O sistema deve permitir montar steps ordenados, com documentos e imagens enviados e vídeo só por link. (UC-013 / US-018)
- RF-045: O sistema deve oferecer copiloto de IA opcional (steps, textos, roteiros, quizzes) cujo resultado só entra após o criador aceitar. (UC-013 / US-018)
- RF-046: O sistema deve permitir definir por step o tipo de entrega (arquivo, link, texto, quiz, vídeo por link) e de correção. (UC-013 / US-018)
- RF-047: O sistema deve corrigir quiz de múltipla escolha pelo gabarito, entrega manual pelo criador e IA com a chave do criador ou do participante, à escolha do criador. (UC-015 / US-019)
- RF-048: O sistema deve marcar o step aprovado ou reprovado, permitir refazer sem limite e liberar o próximo só após aprovação. (UC-014 / US-020)
- RF-049: O sistema não deve travar o avanço por parte corrigida por IA pendente, e só deve concluir a trilha com o Projeto Final aprovado. (UC-014 / US-020)
- RF-050: O sistema deve manter a correção por IA aguardando e avisar quando faltar chave ou crédito. (UC-015 / US-019)
- RF-051: O sistema deve permitir trilhas públicas (achadas por busca), privadas (por link) e de turma (alunos da turma e link com permissão do dono). (UC-016, UC-017 / US-021, US-022)
- RF-052: O sistema deve permitir link convite ou link com pedido de acesso, com validade escolhida, cancelamento e lista de quem entrou. (UC-016 / US-021)
- RF-053: O sistema deve permitir ao dono remover ou banir pessoas escolhidas ou todas; remover mantém o progresso guardado e banir apaga tudo e impede a volta até desbanir. (UC-016 / US-021)
- RF-054: O sistema deve ter "Minhas Trilhas" com capa, título, Projeto Final e progresso. (UC-017 / US-022)
- RF-055: O sistema deve ter Explorar com busca por nome e filtros. (UC-017 / US-022)
- RF-056: O sistema deve exibir destaques (mais populares e recentes) no catálogo. (UC-017 / US-022)
- RF-057: O sistema deve ter Supervisão com step atual, progresso, entregas, tentativas, reprovações e último acesso, avisando o participante. (UC-018 / US-023)
- RF-058: O sistema deve exibir o selo de professor em trilha criada por professor do curso vinculado. (UC-013 / US-018)
- RF-059: O sistema deve permitir denunciar trilha pública. (UC-019 / US-024)
- RF-060: O sistema deve permitir criar um projeto da trilha, com steps como metas e progresso sincronizado. (UC-020 / US-025)

**Plataforma**
- RF-061: O sistema deve apagar os dados guardados no navegador ao sair da conta. (UC-021 / US-026)
- RF-062: O sistema deve permitir usar no celular todos os fluxos principais dos 4 módulos, inclusive montar o layout. (UC-001, UC-002, UC-008, UC-009, UC-013, UC-014 / US-001, US-004, US-007, US-013, US-018, US-020)

## 9. Requisitos não funcionais

- RNF-001 (privacidade): após o logout, 0 dados do usuário (cursos, notas, mensagens) permanecem no armazenamento do navegador; verificado inspecionando o navegador após sair.
- RNF-002 (segurança): chaves de IA e token do Canvas aparecem em 0 respostas enviadas ao navegador e em 0 itens do armazenamento do navegador (comportamento já existente que deve ser preservado).
- RNF-003 (segurança): 100% das tentativas de enviar mensagem de aluno a destinatário não permitido são recusadas pelo servidor.
- RNF-004 (privacidade): 0 exibições do valor de nota escondida pelo professor na visão do aluno.
- RNF-005 (descontinuado nesta versão): a exigência de uso no celular virou RF-062; o critério mensurável depende de Q-015 (larguras de teste).
- RNF-006 (consistência): 100% das mudanças de layout do dashboard e do projeto persistem após recarregar a página e aparecem em outro dispositivo.
- RNF-007 (privacidade): 100% dos participantes de uma trilha veem, antes do primeiro envio de entrega, o aviso de que o criador vê step atual, progresso, entregas, tentativas e último acesso.

## 10. Priorização MoSCoW

| Item | Prioridade | Justificativa |
| --- | --- | --- |
| RF-001 | Must | Dashboard de widgets é o eixo do produto (GOAL-001). |
| RF-002 | Must | Sem catálogo único o dashboard não atende aluno e professor. |
| RF-003 | Must | Personalizar posição e tamanho foi o sentido de "produtividade" pedido. |
| RF-004 | Must | Sem salvar o layout a personalização se perde. |
| RF-005 | Must | A primeira abertura precisa mostrar algo útil. |
| RF-006 | Must | Notas e entregas são o mínimo do aluno (GOAL-002). |
| RF-007 | Must | Mensagens são parte central do Canvas Tools. |
| RF-008 | Should | Atalho de conveniência; mensagens funcionam sem ele. |
| RF-009 | Should | Estatísticas de uso por disciplina agregam valor, mas o produto funciona sem elas. |
| RF-010 | Must | Correções pendentes é a função mais usada do professor. |
| RF-011 | Must | Publicar atividades foi pedido como função nova de professor. |
| RF-012 | Must | Calendário foi pedido como melhoria prioritária ligada a tarefas. |
| RF-013 | Must | Sem painel do dia o calendário não cria tarefas. |
| RF-014 | Must | Liga tarefas ao Canvas, pedido do dono. |
| RF-015 | Must | Estudo em vários dias foi decisão explícita. |
| RF-016 | Must | Evita duplicar cartões; faz parte de RF-015. |
| RF-017 | Must | Conecta Projetos ao dashboard (decisão: todos os módulos entram). |
| RF-018 | Must | Conecta Trilhas ao dashboard e ao fluxo de correção. |
| RF-019 | Must | Define a visão do aluno por curso (GOAL-002). |
| RF-020 | Must | Nota é o dado central do aluno. |
| RF-021 | Must | Soma foi pedida explicitamente. |
| RF-022 | Must | Evita mostrar nota que o professor escondeu. |
| RF-023 | Must | Aluno não pode ver funções de professor. |
| RF-024 | Must | Entrega pelo Vértice foi decisão do dono. |
| RF-025 | Must | Garante saída para atividades que o Vértice não entrega. |
| RF-026 | Must | Comentar pelo Vértice foi decisão do dono. |
| RF-027 | Must | Aluno só fala com quem pode; é regra de segurança. |
| RF-028 | Must | Evita envio acidental. |
| RF-029 | Must | Função nova pedida para o professor. |
| RF-030 | Must | O projeto novo precisa substituir o antigo sem perder tarefas. |
| RF-031 | Must | Porta de entrada do módulo Projetos. |
| RF-032 | Must | Os 8 widgets foram declarados indispensáveis. |
| RF-033 | Must | Integrações reais foram decididas para a v1. |
| RF-034 | Must | Um dos 8 widgets indispensáveis. |
| RF-035 | Must | Agenda e reunião fazem parte dos 8 widgets. |
| RF-036 | Must | Metas fazem parte dos 8 widgets. |
| RF-037 | Must | Atenção pessoal faz parte dos 8 widgets. |
| RF-038 | Must | Liga Projetos a Tarefas. |
| RF-039 | Must | Layout pessoal foi decisão do dono. |
| RF-040 | Must | Compartilhar projeto foi decisão do dono. |
| RF-041 | Must | Sem permissões o compartilhamento é inseguro. |
| RF-042 | Must | Ambientes continuam por decisão do dono. |
| RF-043 | Must | Criar trilha é o núcleo do módulo Trilhas (GOAL-003). |
| RF-044 | Must | Sem steps e materiais não há trilha. |
| RF-045 | Must | Copiloto foi decidido para a v1 (sempre opcional). |
| RF-046 | Must | O criador precisa definir como o step é entregue e corrigido. |
| RF-047 | Must | Correção é a regra central das trilhas. |
| RF-048 | Must | Regras de aprovação e avanço da trilha. |
| RF-049 | Must | Evita trilha travada por IA. |
| RF-050 | Must | Sem aviso o participante fica sem saber o motivo. |
| RF-051 | Must | Acesso às trilhas é requisito do módulo. |
| RF-052 | Must | Links foram decisão do dono. |
| RF-053 | Must | Controle de quem participa foi decisão do dono. |
| RF-054 | Must | Painel obrigatório descrito na visão. |
| RF-055 | Must | Sem busca não há como achar trilhas públicas. |
| RF-056 | Should | Destaques agregam valor, mas o catálogo funciona sem eles. |
| RF-057 | Must | Painel de Supervisão pedido pelo dono. |
| RF-058 | Must | Selo foi pedido como única diferença entre professor e aluno. |
| RF-059 | Must | Trilhas públicas exigem canal de denúncia. |
| RF-060 | Must | Liga Trilhas a Projetos. |
| RF-061 | Must | Privacidade em computador compartilhado. |
| RF-062 | Must | O dono declarou que tudo deve funcionar no celular. |
| RNF-001 | Must | Protege dados de quem usa computador compartilhado (decisão do dono sobre logout). |
| RNF-002 | Must | Preserva a regra existente de que chaves e tokens nunca chegam ao navegador. |
| RNF-003 | Must | Garante que o aluno só fale com destinatários permitidos. |
| RNF-004 | Must | Respeita a nota que o professor escondeu. |
| RNF-006 | Must | Sem persistência confiável a personalização perde o sentido. |
| RNF-007 | Must | A transparência da Supervisão foi decisão do dono. |
| Comunidades e Patrocinadores | Won't | Adiados por decisão do dono. |
| Jogos educativos | Won't | Fora da v1 por decisão do dono. |
| Acessibilidade avançada | Won't | Não é prioridade na v1 por decisão do dono. |
| Entrega de quiz, discussão e ferramenta externa no Vértice | Won't | Vão para o Canvas por decisão do dono. |
| Envio de vídeo para o Vértice nas trilhas | Won't | Só por link por decisão do dono. |

Nota: mais da metade dos itens é Must. O dono declarou que nenhum módulo é mais essencial que outro e, no chat, aceitou a divisão com Should apenas em RF-008, RF-009 e RF-056. A prioridade dos RNF (e de RF-062) não foi decidida pelo dono: é proposta do Iago, pendente de confirmação.

## 11. Métricas de sucesso

- MET-001 (GOAL-001): usuários ativos por mês — linha de base 0 (protótipo sem usuários) — meta a definir (Q-014) — prazo a definir.
- MET-002 (GOAL-001): percentual de usuários que salvam um layout próprio do dashboard — linha de base 0 — meta a definir (Q-014) — prazo a definir.
- MET-003 (GOAL-002): alunos que abrem a visão do aluno em algum curso por mês — linha de base 0 — meta a definir (Q-014) — prazo a definir.
- MET-004 (GOAL-003): projetos e trilhas criados por mês — linha de base 0 — meta a definir (Q-014) — prazo a definir.
- MET-005 (GOAL-001, GOAL-002, GOAL-003): módulos da v1 entregues como descritos neste brief — linha de base 0 de 4 (Dashboard, Tarefas e Canvas Tools existem só como protótipo parcial; Projetos compartilhados e Trilhas não existem) — meta 4 de 4, com um site voltado a aluno e professor — meta de fevereiro de 2027 (meta, não data fixa).

## 12. Riscos

- RISK-001: prazo curto (cerca de 2 meses nas férias) para o escopo de 4 módulos com 5 desenvolvedores — probabilidade: alta, impacto: alto, mitigação: revisar o escopo por módulo a cada 2 semanas e, se necessário, cortar primeiro os itens Should (RF-008, RF-009, RF-056).
- RISK-002: as duas frentes constroem widgets de módulos diferentes e podem divergir no formato — probabilidade: média, impacto: alto, mitigação: combinar entre as frentes, antes de construir, um formato comum de widget.
- RISK-003: dados de alunos (notas, mensagens, supervisão) sem análise de LGPD — probabilidade: média, impacto: alto, mitigação: resolver Q-002 com o Rommeu antes do lançamento; apagar dados no logout; avisar o participante da supervisão.
- RISK-004: visão do aluno só parcialmente pronta e ainda não integrada — probabilidade: média, impacto: médio, mitigação: validar com conta real de aluno antes de integrar.
- RISK-005: dependência de serviços externos (Canvas, Google, OneDrive, GitHub) que podem limitar ou mudar — probabilidade: média, impacto: alto, mitigação: exibir aviso só no widget afetado, sem derrubar o dashboard.
- RISK-006: conteúdo impróprio em trilhas públicas sem moderador definido — probabilidade: média, impacto: alto, mitigação: manter denúncia e definir o moderador (Q-006) antes de abrir trilhas públicas.
- RISK-007: custo de IA e de armazenamento sem responsável definido — probabilidade: média, impacto: médio, mitigação: IA com a chave de quem o criador escolher; vídeo só por link; resolver Q-004 e Q-019.
- RISK-008: público amplo pode precisar de acessibilidade e a v1 não a atende — probabilidade: média, impacto: médio, mitigação: registrar como non-goal e reavaliar após o lançamento.
- RISK-009: selo de professor incorreto se o Canvas não informar o papel — probabilidade: baixa, impacto: médio, mitigação: sem papel confirmado no curso, não exibir o selo.

## 13. Premissas e restrições

**Restrições (confirmadas)**
- Equipe: 3 pessoas no Coração Eucarístico (Dashboard e Tarefas e Projetos) e 2 pessoas em Lourdes (Canvas Tools e Trilhas), mais o Rommeu.
- Cada frente constrói os widgets do próprio módulo.
- Meta de fevereiro de 2027, sem data fixa.
- O Canvas é a fonte de verdade de cursos, alunos, atividades e mensagens.
- IA usa a chave de cada usuário.
- New Quizzes não é importável pelo Vértice.
- O backlog anterior é rascunho e não foi usado como requisito.
- A visão do aluno parcial está no commit e2ae8ba, ainda não integrado à master (fato verificável; a validação é Q-021).
- Decisão confirmada: o calendário fica só no Dashboard (frente Coração Eucarístico), não em Tarefas e Projetos.

**Premissas (não confirmadas)**
- "Versão Win" significa versão 1.
- O dashboard padrão é igual para todos e widgets sem dado ficam vazios.
- O ambiente é pessoal de cada usuário.
- Na trilha, o critério de aprovação é definido por step.
- Link convite e link com pedido de acesso valem para trilha privada e de turma.
- Quem foi removido e volta recupera o progresso; quem é desbanido não recupera.
- Sem chave de IA, a trilha funciona sem os recursos de IA.
- Usuário sem Canvas usa tarefas, projetos e trilhas.
- A soma "/100" supõe que a disciplina vale 100 pontos.
- Desempenho: sem meta fixa na v1.
- As metas vindas de trilha atualizam sozinhas (o prazo delas está em Q-012).

## 14. Glossário

- TERM-001 — Canvas: sistema de cursos usado pela instituição; fonte de verdade de cursos e alunos.
- TERM-002 — Canvas Tools: módulo com tudo que se integra ao Canvas.
- TERM-003 — Widget: bloco do dashboard ou do projeto que o usuário escolhe, move e redimensiona.
- TERM-004 — Dashboard: página inicial composta de widgets.
- TERM-005 — Ambiente: agrupador pessoal de projetos e cursos que filtra a tela.
- TERM-006 — Projeto: espaço de trabalho com 8 widgets, compartilhável.
- TERM-007 — Trilha: sequência de steps que leva a um Projeto Final.
- TERM-008 — Step: etapa de uma trilha, com materiais e entrega.
- TERM-009 — Projeto Final: entrega concreta que a trilha busca construir.
- TERM-010 — Selo de professor: marca de trilha criada pelo professor da matéria vinculada.
- TERM-011 — Link convite: link que dá entrada direta na trilha.
- TERM-012 — Link com pedido de acesso: link cujo acesso o dono aprova.
- TERM-013 — Remover: tira a pessoa da trilha mantendo o progresso.
- TERM-014 — Banir: tira a pessoa, apaga o progresso e impede nova entrada.
- TERM-015 — Soma B: pontos obtidos sobre o total das atividades já entregues (atividade entregue e ainda sem nota: Q-025).
- TERM-016 — Soma C: pontos obtidos sobre o total do semestre.
- TERM-017 — Nota escondida: nota que o professor não liberou ao aluno.
- TERM-018 — Cadeado: indica item que só o administrador altera.
- TERM-019 — Administrador do projeto: quem criou o projeto ou recebeu permissão dele.
- TERM-020 — Tempo de atividade: tempo de atividade do aluno registrado no Canvas.
- TERM-021 — Entrega comum: arquivo, texto, link ou arquivo de mídia enviado ao Canvas pelo Vértice.
- TERM-022 — Visão do aluno: visão do curso voltada ao aluno.
- TERM-023 — Atenção pessoal: nome (mantido da imagem) do widget com a meta semanal de sessões do grupo do projeto; não é privado nem individual (Q-026).
- TERM-024 — Kanban: quadro de colunas de tarefas (BACKLOG, BLOCK, TODO, DOING, DONE).
- TERM-025 — Frente: equipe de um campus que constrói módulos.
- TERM-026 — Turma: grupo de alunos de um curso no Canvas.
- TERM-027 — Chave de IA: credencial do usuário para usar um provedor de IA.
- TERM-028 — Rubrica: critérios de correção usados no Canvas.
- TERM-029 — Quiz: questionário de múltipla escolha.
- TERM-030 — LGPD: lei brasileira de proteção de dados pessoais.
- TERM-031 — Copiloto de IA: ajuda opcional da IA na criação de uma trilha.
- TERM-032 — Supervisão: painel em que o criador acompanha participantes.
- TERM-033 — Moderador: quem analisa denúncias de trilhas públicas.
- TERM-034 — Eisenhower: visão de tarefas por urgente e importante.
- TERM-035 — Passkey: forma de entrar na conta sem senha, usando o dispositivo.
- TERM-036 — Avaliação por pares: atividade em que alunos avaliam o trabalho uns dos outros.
- TERM-037 — Google Drive e OneDrive: serviços de armazenamento de arquivos de onde o Vértice lista documentos.
- TERM-038 — Google Agenda: calendário do Google em que as reuniões do projeto são criadas.
- TERM-039 — Dono do produto: pessoa que conduziu a entrevista, aprova o brief e responde as dúvidas marcadas com seu nome.
- TERM-040 — Rommeu: professor responsável pelo projeto; responde as dúvidas marcadas com o nome dele.

## 15. Dúvidas em aberto

- Q-001: o Vértice deve funcionar sem internet (nada, só consulta ou também criar)? — responsável: Rommeu (via dono do produto).
- Q-002: quais cuidados de LGPD valem para dados de alunos? — responsável: Rommeu.
- Q-003: há restrições da instituição (PUC Minas) para o produto? — responsável: Rommeu.
- Q-004: quem arca com o custo de IA e de armazenamento? — responsável: Rommeu.
- Q-005: como tratar tutor, designer e observador do Canvas (inclusive qual visão o observador abre)? — responsável: Rommeu.
- Q-006: quem modera denúncias de trilhas públicas e o que pode acontecer com a trilha? — responsável: Rommeu.
- Q-007: o selo de professor continua ou some quando o semestre acaba ou a pessoa deixa de ser professora do curso? — responsável: dono do produto.
- Q-008: quanto é "um semestre" na validade do link e quais são as validades disponíveis? — responsável: dono do produto.
- Q-009: o que acontece com meta vencida e há aviso de prazo? — responsável: dono do produto.
- Q-010: entrega ou publicação após o prazo, reenvio, limites de tamanho e o que mostrar se o Canvas recusar? — responsável: dono do produto.
- Q-011: o que conta como "movimentação" de um projeto? — responsável: dono do produto.
- Q-012: as metas vindas de trilha podem ser editadas e qual o prazo delas? — responsável: dono do produto.
- Q-013: o selo vale para o curso ou para a turma vinculada? — responsável: dono do produto.
- Q-014: quais as metas numéricas das métricas MET-001 a MET-004? — responsável: dono do produto.
- Q-015: quais larguras de tela de celular são o padrão de teste e qual o volume (turma maior)? — responsável: dono do produto.
- Q-016: qual critério define "mais popular" nos destaques do catálogo? — responsável: dono do produto.
- Q-017: o que ocorre com participante de reunião sem Google conectado ou sem conta no Vértice e se a reunião é remarcada ou cancelada? — responsável: dono do produto.
- Q-018: o aviso coletivo pode ser feito pelo atalho de mensagem rápida? — responsável: dono do produto.
- Q-019: qual o limite de tamanho e formato de documentos e imagens nas trilhas? — responsável: Rommeu.
- Q-020: alunos da turma entram automaticamente na trilha de turma ou precisam de link? — responsável: dono do produto.
- Q-021: quando e quem valida e integra a visão do aluno (commit e2ae8ba) com conta real de aluno? — responsável: dono do produto.
- Q-022: como o participante aparece na Supervisão (nome de exibição)? — responsável: dono do produto.
- Q-023: o que fazer com a soma "/100" quando a disciplina não soma 100 pontos? — responsável: dono do produto.
- Q-024: o que fazer quando o Canvas não informa o papel da pessoa no curso (afeta a visão do aluno e o selo de professor)? — responsável: Rommeu.
- Q-025: na soma B, uma atividade entregue e ainda sem nota entra ou não? — responsável: dono do produto.
- Q-026: o widget "Atenção pessoal" mantém esse nome, já que é uma meta de sessões do grupo? — responsável: dono do produto.
- Q-027: de onde vem a cor de cada tarefa no calendário (projeto, ambiente ou escolhida)? — responsável: dono do produto.
- Q-028: a tarefa ligada a uma atividade herda o prazo, e mudar o prazo no Canvas atualiza a tarefa? — responsável: dono do produto.
- Q-029: qual a diferença entre "atividades sem nota lançada" e "correções pendentes"? — responsável: dono do produto.
- Q-030: quem define o número da meta semanal e uma reunião agendada conta como sessão? — responsável: dono do produto.
- Q-031: o que acontece quando o criador sai do projeto, transfere a administração ou é removido? — responsável: dono do produto.
- Q-032: quantas trilhas o widget Minhas trilhas mostra e há botão "ver mais"? — responsável: dono do produto.
- Q-033: qual é a fonte de "disciplinas mais acessadas" (acessos no Vértice ou no Canvas)? — responsável: dono do produto.

## 16. Changelog

- **1.0** (2026-12-03): versão inicial, gerada na entrevista de descoberta com o dono do produto a partir da visão em `projects/vertice/vision/`. O backlog anterior (rascunho, nada implementado) não foi usado como requisito. Principais decisões da entrevista: todos os módulos entram na v1, exceto Comunidades e Patrocinadores; widgets abertos a todos; calendário só no dashboard; visão do aluno com soma B/C; Tarefas e Projetos é um módulo e Projetos é compartilhado; Trilhas com correção por step e IA opcional; jogos educativos, acessibilidade avançada e envio de vídeo em trilhas fora do escopo. Aprovado pelo dono do produto em 2026-12-03, após a revisão: ajustes após crítica do dono (rastreabilidade, critérios, premissas, dúvidas). Itens descontinuados: RNF-005 (virou RF-062). Decisões revogadas durante a entrevista, que nunca chegaram a ter ID: marcação vermelha de atividades do Canvas no calendário (trocada por "(Canvas)"), jogos educativos como tipo de entrega, calendário dentro de Tarefas e Projetos, distinção de widgets por papel, "Comentar" que só abria o Canvas (agora também comenta pelo Vértice), envio de vídeo nas trilhas (agora só link) e edição de layout só no desktop (rascunho antigo).
