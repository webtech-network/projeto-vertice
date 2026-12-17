import { ChevronsDown, ChevronsUp, RefreshCw, ExternalLink, Archive, Sparkles, AppWindow } from 'lucide-react';
import { getSupabaseUser } from '@/lib/supabaseServerClient';
import { getCanvasIntegrationMeta } from '@/lib/canvasIntegration';
import { getConfiguredIntegrations } from '@/lib/aiIntegrations';
import CanvasNotConnected from '@/components/CanvasNotConnected';
import MessageBrowser from '@/components/MessageBrowser';
import RoleGuard from '@/components/RoleGuard';
import InfoHint from '@/components/InfoHint';

// No Canvas data is fetched here anymore — MessageBrowser fetches it
// client-side (via /api/canvas/messages) with an IndexedDB stale-while-
// revalidate cache, so navigating to /mensagens paints instantly instead of
// blocking on a Canvas round-trip inside this Server Component render.
export default async function MensagensPage() {
  const { user } = await getSupabaseUser();
  if (!user) return null;

  const [canvas, configuredIntegrations] = await Promise.all([
    getCanvasIntegrationMeta(user.id),
    getConfiguredIntegrations(user.id),
  ]);
  if (!canvas) return <CanvasNotConnected />;

  return (
    <main className="page">
      <section className="cb-hero">
        <div className="cb-hero-text">
          <span className="cb-eyebrow">Canvas Tools / Mensagens</span>
          <h1 className="cb-hero-title">Mensagens</h1>
        </div>
        <div className="cb-hero-right">
        <InfoHint label="Sobre a tela de Mensagens">
          <p>
            Caixa de entrada do Canvas para seus cursos favoritos e publicados, agrupada por curso. Marque cursos como
            favoritos no Painel de Cursos para vê-los aqui.
          </p>
          <p>
            Filtre por curso (ou só mensagens diretas) no seletor "Contexto", expanda/recolha os grupos e responda cada
            conversa sem sair da página — se você tiver um provedor de IA configurado em Perfil, cada conversa também
            ganha sugestão de resposta e revisão de texto assistidas por IA.
          </p>
          <h4>Ícones e botões</h4>
          <ul className="icon-legend">
            <li>
              <ChevronsDown size={14} strokeWidth={1.8} aria-hidden="true" /> Expandir tudo
            </li>
            <li>
              <ChevronsUp size={14} strokeWidth={1.8} aria-hidden="true" /> Recolher tudo
            </li>
            <li>
              <RefreshCw size={14} strokeWidth={1.8} aria-hidden="true" /> Recarregar mensagens
            </li>
            <li>
              <ExternalLink size={14} strokeWidth={1.8} aria-hidden="true" /> Abrir mensagens do curso no Canvas
            </li>
            <li>
              <AppWindow size={14} strokeWidth={1.8} aria-hidden="true" /> Abrir a conversa em nova janela
            </li>
            <li>
              <Archive size={14} strokeWidth={1.8} aria-hidden="true" /> Arquivar conversa
            </li>
            <li>
              <Sparkles size={14} strokeWidth={1.8} aria-hidden="true" /> Resposta assistida por IA
            </li>
          </ul>
        </InfoHint>
        </div>
      </section>

      <RoleGuard
        action="viewMessages"
        fallback={
          <p className="lede">
            Seu papel atual no Canvas não possui acesso à aba de Mensagens.
          </p>
        }
      >
        <MessageBrowser
          currentUserId={canvas.providerUserId ? Number(canvas.providerUserId) : null}
          baseUrl={canvas.baseUrl}
          integrations={configuredIntegrations}
        />
      </RoleGuard>
    </main>
  );
}
