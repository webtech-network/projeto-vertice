import { notFound } from 'next/navigation';
import { requireCanvasIntegrationMeta } from '@/lib/canvasIntegration';
import { getConfiguredIntegrations } from '@/lib/aiIntegrations';
import CanvasNotConnected from '@/components/CanvasNotConnected';
import MessageWindow from '@/components/MessageWindow';

export const metadata = { title: 'Mensagem — Vértice' };

export default async function MessageWindowPage({ params, searchParams }) {
  const { conversationId } = await params;
  const { course } = (await searchParams) || {};
  if (!/^\d+$/.test(conversationId)) notFound();

  const { user, canvas } = await requireCanvasIntegrationMeta();
  if (!user) return null;
  if (!canvas) return <CanvasNotConnected />;
  const integrations = await getConfiguredIntegrations(user.id);

  return (
    <MessageWindow
      conversationId={conversationId}
      courseId={/^\d+$/.test(course ?? '') ? course : null}
      currentUserId={canvas.providerUserId ? Number(canvas.providerUserId) : null}
      baseUrl={canvas.baseUrl}
      integrations={integrations}
    />
  );
}
