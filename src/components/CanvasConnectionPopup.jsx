'use client';

import { useEffect, useState } from 'react';
import { Link2, AlertTriangle } from 'lucide-react';
import Modal from './Modal';
import { useRole } from './ViewRoleProvider';

const DISMISS_KEY = 'vertice:canvas-popup-dismissed';

/**
 * Popup proativo exibido quando `NEXT_PUBLIC_ROLES_ENABLED=true` e o usuário
 * está sem conexão Canvas ativa ou com token expirado sem refresh (ADR-0028).
 * Dispensável por sessão via `sessionStorage`; enquanto desconectado, os
 * recursos correlatos ao Canvas permanecem bloqueados.
 */
export default function CanvasConnectionPopup() {
  const { rolesLoaded, canvasConnected, statusError, tokenInvalid, rolesFeatureEnabled } = useRole();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      setDismissed(window.sessionStorage.getItem(DISMISS_KEY) === '1');
    } catch {
      setDismissed(false);
    }
  }, []);

  if (!rolesFeatureEnabled || !rolesLoaded || statusError) return null;
  if (canvasConnected && !tokenInvalid) return null;
  if (dismissed) return null;

  function handleContinueWithout() {
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // best-effort
    }
    setDismissed(true);
  }

  const title = tokenInvalid ? 'Reconectar conta do Canvas' : 'Conecte sua conta do Canvas';

  return (
    <Modal title={title} onClose={handleContinueWithout}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
          {tokenInvalid ? (
            <AlertTriangle
              size={22}
              strokeWidth={1.8}
              style={{ color: 'var(--ds-warning)', flexShrink: 0 }}
              aria-hidden="true"
            />
          ) : (
            <Link2
              size={22}
              strokeWidth={1.8}
              style={{ color: 'var(--ds-link)', flexShrink: 0 }}
              aria-hidden="true"
            />
          )}
          <p style={{ margin: 0, lineHeight: 1.5 }}>
            {tokenInvalid
              ? 'Sua conexão com o Canvas expirou e não pôde ser renovada automaticamente. Reconecte para voltar a acessar cursos, notas, mensagens, quizzes e ferramentas de IA.'
              : 'Para acessar seus cursos, notas, mensagens, quizzes e geração de questões por IA, conecte o Vértice à sua conta do Canvas. Sem a conexão, apenas as ferramentas pessoais (como Tarefas) ficam disponíveis.'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={handleContinueWithout}>
            Continuar sem Canvas
          </button>
          <a href="/api/auth/login?connect=1" className="btn btn-primary">
            Conectar ao Canvas
          </a>
        </div>
      </div>
    </Modal>
  );
}
