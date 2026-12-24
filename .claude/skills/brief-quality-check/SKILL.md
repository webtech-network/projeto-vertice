---
name: brief-quality-check
description: Executa o checklist de qualidade (gate de versão) sobre uma
versão do Product Brief. Use antes de empacotar qualquer versão (1.0, 1.1,
2.0 etc.) e sempre que o comando verificar-qualidade for chamado.
---

# Checklist de qualidade do Product Brief

Nenhuma versão é empacotada sem passar por este checklist. Rode item por
item contra o conteúdo do brief (não contra a entrevista crua).

## Itens do checklist

1. Todas as 16 seções estão presentes (mesmo que marcadas "Não se aplica"
   com justificativa).
2. Todo caso de uso (UC-NNN) tem ao menos um ator associado; todo ator
   (ACT-NNN) aparece em ao menos um caso de uso.
3. Toda user story (US-NNN) tem critérios de aceitação verificáveis (sem
   ambiguidade, testáveis) e está ligada a um caso de uso existente.
4. Todo requisito funcional (RF-NNN) está ligado a um caso de uso ou
   história existente; todo requisito não funcional (RNF-NNN) tem métrica
   mensurável, não qualitativa.
5. Todo item da tabela MoSCoW tem prioridade e justificativa preenchidas
   (Must sem justificativa reprova o item).
6. Todo goal (GOAL-NNN) tem ao menos uma métrica (MET-NNN) ligada.
7. Não há contradição entre seções (ex.: processo de negócio descreve uma
   exceção que o caso de uso correspondente não cobre; um requisito
   funcional contradiz um non-goal).
8. Nenhum requisito funcional cai dentro do que foi declarado como
   non-goal.
9. Todo termo específico de negócio usado no documento está no glossário
   (seção 14).
10. Premissas e dúvidas em aberto (seções 13 e 15) estão listadas
    explicitamente — "nenhuma" só é válido se de fato não houver nada não
    confirmado.
11. (Só modo revisão) Todo CR aberto referenciado na entrevista aparece no
    changelog (seção 16) marcado como aceito, rejeitado ou adiado.

## Como rodar

1. Leia o brief seção por seção.
2. Para cada item do checklist acima, marque aprovado ou reprovado, citando
   o ID ou a seção específica que causou a reprovação (não basta dizer
   "reprovado" sem apontar onde).
3. Se qualquer item reprovar, a versão não é empacotada: volte para a
   entrevista (modo descoberta) ou para a análise de impacto (modo revisão)
   para resolver a lacuna.
4. Salve o resultado em `quality-report.md`, na mesma pasta da versão.

## Formato de saída (quality-report.md)

```
# Quality Report — versão <X.Y>

| # | Item | Resultado | Observação |
| --- | --- | --- | --- |
| 1 | Todas as 16 seções presentes | Aprovado | — |
| 2 | Todo UC tem ator / todo ator tem UC | Reprovado | ACT-003 não aparece em nenhum UC |
...

**Resultado final:** Aprovado | Reprovado (com N itens pendentes)
```
