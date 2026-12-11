---
title: Administração — e-mail (SMTP)
status: implemented
domain: backend
updated: 2026-12-09
---

# E-mail do sistema (SMTP)

> Configuração única de SMTP, usada por todas as mensagens do sistema.

## Comportamento

- Campos: servidor, porta (1–65535, padrão 587), segurança (`starttls` | `tls`; trocar ajusta a
  porta 587/465), usuário (≤200), senha (só escrita, ≤400; em branco mantém), nome do remetente
  (padrão `APP_NAME`, uma linha), e-mail do remetente (vazio usa o usuário se for e-mail),
  responder para (opcional).
- **Salvar** só com mudança, mostrando antes/depois (senha só como "alterada"). **Remover senha**
  com confirmação. **Enviar teste** para o próprio admin com a configuração salva (10 a cada 10 min).
- Selo: Não configurado · Configurado, não testado · Teste concluído em … · Falha no último teste.
  Mudar campo de conexão volta a "não testado".

## Dados

`app_settings` chave `smtp`; a senha fica no **Vault** e nunca volta ao navegador
(a API devolve `hasPassword`).

## Arquivos-chave

| Arquivo | Papel |
| --- | --- |
| `src/lib/admin/smtpConfig.js` | validação e regras puras |
| `src/lib/admin/mailer.js` | transporte e tradução de erros |
| `src/app/api/admin/settings/email/` | GET/PUT e teste |

## Invariantes e gotchas

- STARTTLS usa `requireTLS`; certificado sempre validado. Limites de 15 s (conexão) e 30 s (envio).
- Erros traduzidos nunca repetem credenciais; os demais são cortados em 200 caracteres.

## Dependências

- [administracao.md](administracao.md) · [ADR-0030](../decisions/0030-administracao-contas-e-bloqueio.md)
