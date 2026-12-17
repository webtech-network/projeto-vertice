---
title: Mensagem em outra janela
status: implemented
domain: canvas
updated: 2026-12-16
---

# Mensagem em outra janela

> Abrir uma conversa numa janela própria, para ler e responder enquanto a janela principal fica
> livre para navegar (ex.: conferir as questões de uma atividade).

## Comportamento

- Vale para a aba Mensagens do curso e a tela `/mensagens` (mesmo `MessageList`). Botão **Abrir em
  nova janela** na coluna Ações, na conversa expandida e no popup "Responder".
- A janela (`/mensagens/janela/[conversationId]?course=<id>`) não tem sidebar nem topbar: assunto,
  participantes, thread e resposta (com "Melhorar com IA"), favoritar, arquivar/desarquivar,
  recarregar e abrir no Canvas. Uma janela por conversa; repetir o clique só a traz para a frente.
- Na janela principal a conversa é **recolhida**.
- Rascunho do popup "Responder" vai junto: o popup só fecha quando a nova janela confirma que o
  recebeu. Se a janela já estava aberta, o rascunho fica onde está, com aviso.
- Pop-up bloqueado pelo navegador: aviso pedindo para liberar; nada muda.
- Responder, favoritar, arquivar e desarquivar na janela **atualizam a principal** sem recarregar.
- Fechar a janela com resposta não enviada pede confirmação do navegador.
- Rascunho salvo do popup (`reply:<id>`) vai para a janela também pelo botão da linha; resposta
  enviada lá o apaga (`MessageWindowSync`, sempre montado). Modelos: só no popup.
- Abrir na janela atualiza a contagem de não lidas; ações em lote da principal avisam a janela
  (`{ type: 'bulk', action, ids }`). "Abrir no Canvas" filtra pelo curso só quando é certo.
- Permissões iguais às da lista (`viewMessages` para abrir, `sendMessages` para responder/arquivar).

## Arquivos-chave

| Arquivo | Papel |
| --- | --- |
| `src/app/mensagens/janela/` | Rota e layout da janela |
| `src/components/MessageWindow.jsx` | Conteúdo da janela |
| `src/components/ReplyComposer.jsx` · `ThreadList.jsx` | Resposta e thread (também usados na lista) |
| `src/lib/messageWindow.js` | Abrir a janela, rascunho e canal entre janelas |
| `src/components/MessageWindowSync.jsx` | Aplica no cache da principal o que a janela fez |

## Dados e persistência

Sem rota de API nova: usa `/api/canvas/conversations/[id]`. O rascunho passa pelo `localStorage`
e é apagado assim que a janela o lê. Os avisos entre janelas usam `BroadcastChannel`.

## Decisões

- [ADR-0037](../decisions/0037-mensagem-em-janela-propria.md)

## Dependências

- [messages.md](messages.md) · [routing-and-shell.md](../platform/routing-and-shell.md)
