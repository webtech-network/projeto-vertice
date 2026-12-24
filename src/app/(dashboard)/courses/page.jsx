import { requireCanvasIntegrationMeta } from '@/lib/canvasIntegration';
import CanvasNotConnected from '@/components/CanvasNotConnected';
import CourseBrowser from '@/components/CourseBrowser';
import CoursesHelp from '@/components/CoursesHelp';
import InfoHint from '@/components/InfoHint';

// No Canvas data is fetched here anymore — CourseBrowser fetches it
// client-side (via /api/canvas/courses) with an IndexedDB stale-while-
// revalidate cache, so navigating to /courses paints instantly instead of
// blocking on a Canvas round-trip inside this Server Component render.
export default async function CoursesPage() {
  const { user, canvas } = await requireCanvasIntegrationMeta();
  if (!user) {
    return null; // proxy já redireciona requests não autenticados pra /login
  }
  if (!canvas) {
    return <CanvasNotConnected />;
  }

  return (
    <main className="page">
      <CourseBrowser
        currentUserId={canvas.providerUserId ? Number(canvas.providerUserId) : null}
        infoHint={
          <InfoHint label="Sobre o Painel de Cursos">
            <CoursesHelp />
          </InfoHint>
        }
      />
    </main>
  );
}
