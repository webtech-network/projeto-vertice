# Quality Report — versão 1.0 (revisada em 2026-12-03)

Checagem sobre `product-brief.md` após a crítica do dono: leitura seção por seção, mais verificação automática de rastreabilidade (16 seções, 8 atores, 21 UC, 27 US, 62 RF, 6 RNF vigentes + 1 descontinuado, 3 GOAL, 5 MET, 33 dúvidas, 40 termos).

| # | Item | Resultado | Observação |
| --- | --- | --- | --- |
| 1 | Todas as 16 seções presentes | Aprovado | Seções 1 a 16 presentes. |
| 2 | Todo UC tem ator / todo ator tem UC | Aprovado | Os 21 UC têm ator; ACT-001 a ACT-008 aparecem em ao menos um UC (ACT-008 em UC-019). UC-009 passou a listar ACT-001, 002, 003 e 006. |
| 3 | Toda US tem critérios verificáveis e UC existente | Aprovado | US-001 a US-027 com UC existente e critérios. US-002, 003, 011 e 014 ganharam critérios para os widgets de RF-008, RF-009 e RF-038. |
| 4 | Todo RF ligado a UC/US; todo RNF mensurável | Aprovado | RF-001 a RF-062 ligados a UC e US existentes. RNF-001 a RNF-004, RNF-006 e RNF-007 têm número ou percentual verificável. RNF-005 foi descontinuado: o uso no celular virou RF-062, porque seu critério mensurável depende de Q-015 (aberta). |
| 5 | Todo item MoSCoW com prioridade e justificativa | Aprovado | Todos os RF, cada RNF vigente e os 5 Won't têm prioridade e justificativa. |
| 6 | Todo GOAL com ao menos uma MET | Aprovado | GOAL-001 (MET-001, 002, 005), GOAL-002 (MET-003, 005), GOAL-003 (MET-004, 005). |
| 7 | Sem contradição entre seções | Aprovado | Resolvidas: non-goal de vídeo × entrega de mídia (vale só para trilhas); calendário só no dashboard; soma B agora definida sobre "atividades já entregues" (caso sem nota: Q-025); baseline de MET-005 corrigido. As decisões revogadas na entrevista estão listadas no changelog (seção 16). |
| 8 | Nenhum RF dentro de um non-goal | Aprovado | RF-024 (arquivo de mídia já gravado) e RF-044 (vídeo por link) não violam os non-goals. |
| 9 | Termos de negócio no glossário | Aprovado | 40 termos, incluindo "dono do produto" × "Rommeu" (que separam a coluna "responsável" das dúvidas). |
| 10 | Premissas e dúvidas explícitas | Aprovado | 11 premissas e 33 dúvidas, cada uma com responsável. Premissas movidas para fatos/decisões quando confirmadas (calendário no Dashboard; commit e2ae8ba). |
| 11 | (Só modo revisão) CRs no changelog | Não se aplica | Versão 1.0; não há change requests. |

**Resultado final:** Aprovado.

## Ressalvas (não reprovam, mas pedem atenção)

- **MoSCoW:** 65 de 73 linhas são Must (acima de 50%). O dono aceitou no chat a divisão com Should só em RF-008, RF-009 e RF-056. A prioridade dos RNF e de RF-062 **não foi decidida pelo dono**: é proposta do Iago, pendente de confirmação.
- **US-024:** tem um só critério verificável, porque quem analisa a denúncia depende do Rommeu (Q-006).
- **Métricas:** as metas numéricas de MET-001 a MET-004 estão "a definir" (Q-014).
- **Premissa "versão Win = versão 1":** o dono não confirmou; segue como premissa.

Status do brief: **aprovado** pelo dono do produto, por confirmação explícita no chat em 2026-12-03. As ressalvas acima seguem abertas e viram dúvidas ou ajustes em versões futuras.
