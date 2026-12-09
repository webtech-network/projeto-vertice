import { requireRole } from '@/lib/roles/guard';
import { getConfiguredIntegrations } from '@/lib/aiIntegrations';
import QuestionGenerator from '@/components/QuestionGenerator';
import TeacherOnlyGuard from '@/components/TeacherOnlyGuard';

export default async function QuestoesPage() {
  const { user, error } = await requireRole(null, { action: 'useAI', requireCanvas: false });
  if (!user) {
    return null; // proxy already redirects unauthenticated requests to /login
  }
  if (error) {
    return <TeacherOnlyGuard action="useAI" />;
  }

  const configuredIntegrations = await getConfiguredIntegrations(user.id);

  return (
    <TeacherOnlyGuard action="useAI">
      <main className="page">
        <h1>Questões</h1>
        <p className="lede">Gere questões no padrão ENADE com IA, revise e salve um arquivo pronto para importar.</p>

        <QuestionGenerator integrations={configuredIntegrations} />
      </main>
    </TeacherOnlyGuard>
  );
}
