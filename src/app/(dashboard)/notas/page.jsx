import { requireCanvasIntegrationMeta } from '@/lib/canvasIntegration';
import CanvasNotConnected from '@/components/CanvasNotConnected';
import StudentGradesBoard from '@/components/StudentGradesBoard';
import InfoHint from '@/components/InfoHint';

export default async function StudentGradesPage() {
  const { user, canvas } = await requireCanvasIntegrationMeta();
  if (!user) {
    return null;
  }
  if (!canvas) {
    return <CanvasNotConnected />;
  }

  return (
    <main className="page">
      <div className="page-title-row">
        <h1>Notas do Aluno</h1>
        <InfoHint label="Sobre a aba Notas">
          <p>
            Acompanhe suas notas por curso desconsiderando quizzes automaticamente (Classic Quizzes e New Quizzes).
          </p>
          <p>
            Quando o total de atividades elegíveis ultrapassa 100 pontos, o Vértice seleciona de forma inteligente um
            subconjunto que fecha 100 pontos. Você pode marcar ou desmarcar qualquer atividade e simular notas nas
            pendentes; suas escolhas ficam salvas por curso.
          </p>
        </InfoHint>
      </div>
      <StudentGradesBoard />
    </main>
  );
}
