---
title: Administração — comunicados por e-mail
status: implemented
domain: backend
updated: 2026-12-09
---

# Comunicados por e-mail

> Admin escreve um comunicado do serviço e envia às contas (não é publicidade — LGPD).
> Não confundir com [Mensagens do Canvas](messages.md).

## Composição

- Assunto (≤150, uma linha) e texto formatado (≤10.000 caracteres, 20 imagens, 80 KB de HTML).
- Editor Tiptap: título/subtítulo, negrito, itálico, sublinhado, tachado, cor e destaque, listas,
  citação, alinhamento, link, imagem por URL, emoji, linha, desfazer/refazer, limpar.
- Rascunho (assunto, texto, destinatários) guardado no `localStorage` até o envio.
- Destinatários: todas as ativas menos a minha, ou selecionadas. Bloqueadas e sem e-mail válido
  (inclui `*.invalid`) aparecem desabilitadas com o motivo.

## Envio

- **Teste para mim** (`[Teste]`, fora do histórico, 10/10 min). **Revisar e enviar**: diálogo com
  prévia, destinatários e alertas.
- Servidor revalida, grava em transação e envia em segundo plano: uma mensagem por conta, pausa de
  300 ms, um envio por vez (409), situação reconferida, falha isolada não interrompe; erro de
  autenticação/conexão falha as restantes e encerra.
- Histórico: Enviando · Enviado · Com falhas · Interrompido (pendentes sem envio ativo). Detalhe por
  destinatário, **Reenviar a quem não recebeu** e **Usar como base**. A tela consulta a cada 2 s.

## Segurança do conteúdo

- Sempre sanitizado (lista de permissão em `sanitize.js`), no navegador e no servidor. Prévia em
  `iframe sandbox=""`. E-mail `multipart/alternative`, tabelas de 600 px e estilos inline.

## Arquivos-chave

| Arquivo | Papel |
| --- | --- |
| `src/lib/admin/broadcast/{sanitize,template,sender}.js` | conteúdo e fila |
| `src/app/api/admin/messages/route.js` | API |
| `src/components/admin/AdminMessages.jsx` | tela |

## Invariantes e gotchas

- A fila vive no processo Node: instância única. Após interrupção, a mensagem em trânsito pode
  chegar duas vezes.
- Mensagens de erro gravadas não contêm endereços.
- `package.json` fixa `htmlparser2` 10 sob `sanitize-html`: a 12 é só ESM e quebra em Node < 22.12.

## Dependências

- [admin-email.md](admin-email.md) · [ADR-0030](../decisions/0030-administracao-contas-e-bloqueio.md)
