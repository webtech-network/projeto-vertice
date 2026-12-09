'use client';

import { useMemo, useState } from 'react';
import GradesTeacherView from './GradesTeacherView';
import GradesStudentView from './GradesStudentView';
import { consolidate } from '@/lib/grades/consolidate';
import { refreshCourseGrades } from '@/lib/query/canvasQueries';

// Aba "Notas" do curso. O papel vem do servidor (payload.role): professor/tutor
// vê a consolidação da turma; aluno, a das próprias notas. O PDF é gerado no
// navegador com jsPDF carregado sob demanda (lib/grades/gradesPdf.js).
// Especificação: specs/capabilities/course-grades.md.
export default function CourseGrades({ data, courseId, courseName, focusStudent = null }) {
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const c = useMemo(() => (data?.items ? consolidate(data) : null), [data]);

  if (data?.role === 'other') {
    return <p className="lede">Não há visão de notas para o seu papel neste curso.</p>;
  }
  if (!c || c.items.length === 0) {
    return <p className="lede">Este curso ainda não tem atividades com pontuação para consolidar.</p>;
  }

  // Busca as notas de novo no Canvas (ignora o cache do servidor) e atualiza a aba.
  async function onRefresh() {
    if (!courseId) return;
    setRefreshing(true);
    setPdfError(null);
    try {
      await refreshCourseGrades(courseId);
    } catch (err) {
      console.error('[grades] atualização falhou:', err?.message);
      setPdfError('Não foi possível atualizar os dados. Tente novamente.');
    } finally {
      setRefreshing(false);
    }
  }

  async function onPdf({ onlyActive = true } = {}) {
    setPdfBusy(true);
    setPdfError(null);
    try {
      const { generateGradesPdf } = await import('@/lib/grades/gradesPdf');
      await generateGradesPdf(c, { courseName, onlyActive });
    } catch (err) {
      console.error('[grades] pdf falhou:', err?.message);
      setPdfError('Não foi possível gerar o PDF. Tente novamente.');
    } finally {
      setPdfBusy(false);
    }
  }

  return (
    <>
      {pdfError && (
        <p className="alert alert-error" role="alert">
          {pdfError}
        </p>
      )}
      {c.role === 'teacher' ? (
        <GradesTeacherView
          c={c}
          courseId={courseId}
          pdfBusy={pdfBusy}
          onPdf={onPdf}
          onRefresh={onRefresh}
          refreshing={refreshing}
          focusStudent={focusStudent}
        />
      ) : (
        <GradesStudentView c={c} pdfBusy={pdfBusy} onPdf={onPdf} onRefresh={onRefresh} refreshing={refreshing} />
      )}
    </>
  );
}
