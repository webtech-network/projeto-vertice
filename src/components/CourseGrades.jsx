'use client';

import { useMemo, useState } from 'react';
import GradesTeacherView from './GradesTeacherView';
import GradesStudentView from './GradesStudentView';
import { consolidate } from '@/lib/grades/consolidate';

// Aba "Notas" do curso. O papel vem do servidor (payload.role): professor/tutor
// vê a consolidação da turma; aluno, a das próprias notas. O PDF é gerado no
// navegador com jsPDF carregado sob demanda (lib/grades/gradesPdf.js).
// Especificação: specs/capabilities/course-grades.md.
export default function CourseGrades({ data, courseName, focusStudent = null }) {
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState(null);
  const c = useMemo(() => (data?.items ? consolidate(data) : null), [data]);

  if (data?.role === 'other') {
    return <p className="lede">Não há visão de notas para o seu papel neste curso.</p>;
  }
  if (!c || c.items.length === 0) {
    return <p className="lede">Este curso ainda não tem atividades com pontuação para consolidar.</p>;
  }

  async function onPdf({ onlyActive = true, scope = null } = {}) {
    setPdfBusy(true);
    setPdfError(null);
    try {
      const { generateGradesPdf } = await import('@/lib/grades/gradesPdf');
      await generateGradesPdf(scope ?? c, { courseName, onlyActive });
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
        <GradesTeacherView c={c} pdfBusy={pdfBusy} onPdf={onPdf} focusStudent={focusStudent} />
      ) : (
        <GradesStudentView c={c} pdfBusy={pdfBusy} onPdf={onPdf} />
      )}
    </>
  );
}
