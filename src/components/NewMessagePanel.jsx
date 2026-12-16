'use client';

import { useState } from 'react';
import ComposeMessage from './ComposeMessage';
import { useRole } from './ViewRoleProvider';

// "Nova mensagem" da tela Mensagens: a mensagem sempre é de um curso, então
// primeiro escolhe-se o curso e, dentro dele, vale a visão do usuário NESTE
// curso (ADR-0028): professor/tutor enviam a todos os alunos; aluno escolhe
// professores e colegas. Mesmo ComposeMessage da aba Mensagens do curso.
function CourseCompose({ courseId, integrations, onCancel }) {
  const { role, isStudentView, can, rolesFeatureEnabled, rolesLoaded } = useRole(courseId);
  const canSend = rolesFeatureEnabled ? can('sendMessages') : true;
  const canBroadcast = rolesFeatureEnabled ? canSend && (role === 'teacher' || role === 'ta') : !isStudentView;

  // Sem os papéis carregados a decisão sairia errada (aluno vendo o envio em massa).
  if (!rolesLoaded) return <p className="message-empty-hint">Verificando permissões…</p>;

  if (!canSend || (!isStudentView && !canBroadcast)) {
    return (
      <p className="lede">
        Seu papel neste curso não permite enviar mensagens por aqui.{' '}
        <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel}>
          Fechar
        </button>
      </p>
    );
  }

  return (
    <ComposeMessage
      key={courseId}
      courseId={courseId}
      integrations={integrations}
      studentView={isStudentView}
      initialOpen
      embedded
      onCancel={onCancel}
    />
  );
}

export default function NewMessagePanel({ courses, defaultCourseId = '', integrations, onClose }) {
  const [courseId, setCourseId] = useState(defaultCourseId);

  return (
    <div className="compose-message">
      <div className="compose-message-header">
        <h2>Nova mensagem</h2>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
          Cancelar
        </button>
      </div>
      <label className="compose-message-field">
        <span>Curso</span>
        <select value={courseId} onChange={(e) => setCourseId(e.target.value)} aria-label="Curso da mensagem">
          <option value="">Escolha o curso…</option>
          {courses.map((course) => (
            <option key={course.id} value={String(course.id)}>
              {course.name}
            </option>
          ))}
        </select>
      </label>
      {courseId && <CourseCompose courseId={courseId} integrations={integrations} onCancel={onClose} />}
    </div>
  );
}
