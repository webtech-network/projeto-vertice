'use client';

import { useIsRestoring } from '@tanstack/react-query';
import CourseGrades from './CourseGrades';
import { useCourseGradesQuery } from '@/lib/query/canvasQueries';

// Consolidação das PRÓPRIAS notas do aluno (situação, quanto falta para 60 %, grupos,
// atividades) com exportação em PDF. Mesma rota/cálculo da aba do professor; a rota só
// devolve ao aluno os dados dele. Especificação: specs/capabilities/course-grades.md.
export default function StudentGradesConsolidation({ courseId, courseName = '' }) {
  const isRestoring = useIsRestoring();
  const query = useCourseGradesQuery(courseId, { enabled: Boolean(courseId) && !isRestoring });

  if (isRestoring || (query.isPending && !query.data)) {
    return <div className="notas-loading">Carregando consolidação das notas...</div>;
  }
  if (query.error && !query.data) {
    return (
      <div className="notas-error">
        <p>Erro ao carregar a consolidação: {query.error.message}</p>
        <button type="button" className="btn-secondary btn-sm" onClick={() => query.refetch()}>
          Tentar novamente
        </button>
      </div>
    );
  }
  return <CourseGrades key={courseId} data={query.data} courseId={courseId} courseName={courseName} />;
}
