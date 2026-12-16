// Fila de envio no próprio processo (ADR-0030): um envio por vez, uma mensagem
// por conta. As dependências são injetadas para testar sem rede nem banco.

const state = (globalThis.__verticeBroadcast ??= { busy: false, messageId: null });

/** Reserva o único envio. Devolve null se já houver um em andamento. */
export function reserveSend() {
  if (state.busy) return null;
  state.busy = true;
  return {
    start(messageId, run) {
      state.messageId = messageId;
      return Promise.resolve()
        .then(run)
        .catch((error) => console.error('[admin] envio interrompido:', error.message))
        .finally(release);
    },
    release,
  };
}

function release() {
  state.busy = false;
  state.messageId = null;
}

export const sendingMessageId = () => state.messageId;
export const isSending = () => state.busy;

/**
 * @param {object} deps
 * @param {string[]} deps.userIds pendentes
 * @param {(id) => Promise<{email, active}|null>} deps.getRecipient situação na hora do envio
 * @param {(email) => Promise<void>} deps.send
 * @param {(ids: string[], status, error?) => Promise<void>} deps.record
 */
export async function runBroadcast({
  userIds,
  getRecipient,
  send,
  record,
  isFatal,
  describeError,
  pauseMs = 300,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}) {
  for (let i = 0; i < userIds.length; i += 1) {
    const userId = userIds[i];
    try {
      const recipient = await getRecipient(userId);
      if (!recipient) await record([userId], 'falhou', 'Conta excluída.');
      else if (!recipient.active) await record([userId], 'falhou', 'Conta bloqueada.');
      else if (!recipient.email) await record([userId], 'falhou', 'Conta sem e-mail válido.');
      else {
        await send(recipient.email);
        await record([userId], 'enviado');
      }
    } catch (error) {
      const message = describeError(error);
      if (isFatal(error)) {
        await record(userIds.slice(i), 'falhou', message);
        return;
      }
      await record([userId], 'falhou', message);
    }
    if (i < userIds.length - 1) await sleep(pauseMs);
  }
}

export function broadcastStatus({ sending, pending, failed }) {
  if (sending) return 'Enviando';
  if (pending > 0) return 'Interrompido';
  return failed > 0 ? 'Com falhas' : 'Enviado';
}
