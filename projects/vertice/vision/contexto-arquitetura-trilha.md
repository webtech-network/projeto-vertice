# Contexto: Trilha de arquitetura do Vértice (site de onboarding técnico)

> Fonte: https://vertice-trilha-arquitetura.rommelcarneiro.chatgpt.site (lido em
> 2026-12-01). Material didático sobre a arquitetura **que já existe**. Serve ao Iago como
> contexto do estado atual. **Não é requisito nem proposta**; o Iago não propõe solução
> técnica. Os detalhes de código existem para localizar impacto, não para decidir como fazer.

## Visão geral

O Vértice ajuda professores a organizar tarefas, projetos e atividades acadêmicas. Com o
Canvas conectado (opcional), consultam cursos, corrigem trabalhos e importam questões.

**Quem é dono dos dados:** cursos, alunos, atividades e mensagens têm o **Canvas como
fonte de verdade**. Tarefas, ambientes e notas próprias pertencem ao Vértice (PostgreSQL).

## Blocos do sistema

Cliente Web (navegador/PWA) · Servidor Next.js · Supabase auto-hospedado · CLI de
importação · e externos: Canvas LMS, provedores de IA, conexões OAuth Google/GitHub, Google
Analytics (métricas de uso).

## Fluxos principais

- **Importar questões:** professor revisa o JSON; o servidor valida (erro estrutural
  **bloqueia**; schema só **avisa**) e importa pelo token do usuário guardado no Vault.
- **Gerar questões com IA:** prompt resolvido no servidor e enviado ao provedor; chaves
  nunca chegam ao navegador.
- **Salvar tarefa:** grava no Postgres (RLS por usuário); Realtime sincroniza outros
  dispositivos com conciliação por "última escrita vence".
- **Login pelo Canvas:** vira sessão Supabase.

## Cache e dados locais (comportamento atual)

- Consultas do Canvas ficam em cache no navegador (TanStack Query + IndexedDB, por
  usuário). Validade: 30 s (live), 2 min (volátil), 12 h (estável). Retenção da cópia
  persistida: 20 dias. Pode mostrar dado antigo e revalidar.
- PWA: o service worker guarda a interface e ignora `/api`. Tokens GitHub/Google ficam no
  IndexedDB; preferências de interface no localStorage.

## Segurança (comportamento atual)

- RLS restringe o que cada usuário lê/escreve. Tokens do Canvas e chaves de IA ficam no
  Vault e nunca chegam ao navegador; tabelas de segredos não vão ao Realtime.
- Observação para o Iago: a trilha afirma que dados locais ficam em IndexedDB/localStorage,
  o que se relaciona com o ponto "dados locais continuam após logout" do backlog
  **rascunho** anterior (nada dele foi implementado).

## Itens que a trilha destaca como cuidado ao mexer

- CLI e servidor compartilham `canvasClient.js`, `quizValidation.js` e `quiz.schema.json`.
- `quiz_id` deste fluxo = Classic Quizzes (New Quizzes não é importável).
- Diagnósticos típicos: dado desatualizado no curso (cache); tarefa não atualiza em outro
  dispositivo (Realtime); aviso de schema que deixa passar para a revisão.
