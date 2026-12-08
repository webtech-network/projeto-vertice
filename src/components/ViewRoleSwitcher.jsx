'use client';

import { useParams } from 'next/navigation';
import { Eye, GraduationCap, Palette, Presentation, UserCog } from 'lucide-react';
import { useRole, useViewRole } from './ViewRoleProvider';
import { useActiveCourseId } from '@/lib/activeCourseStore';
import { APP_VIEW_ROLE_LABELS } from '@/lib/courseRoles';
import { ROLE_LABELS } from '@/lib/roles/permissions';

// Mesmos ícones por papel do filtro "Papel" de /courses (RoleFilterDropdown).
const ROLE_ICONS = {
  teacher: Presentation,
  ta: UserCog,
  designer: Palette,
  student: GraduationCap,
  observer: Eye,
};

const LEGACY_OPTIONS = [
  { value: 'teacher', label: APP_VIEW_ROLE_LABELS.teacher, Icon: Presentation },
  { value: 'student', label: APP_VIEW_ROLE_LABELS.student, Icon: GraduationCap },
];

/**
 * Papel da pessoa NO CURSO aberto (Topbar). O papel só vale na visão do curso:
 * fora de um curso (Dashboard, Tarefas, Mensagens...) nada aparece.
 * O curso é o da URL (`/courses/[courseId]`) ou o expandido na lista de
 * `/courses` (registrado por CourseWorkspaceTabs em `activeCourseStore`).
 * Cada papel usa o próprio ícone (Aluno = capelo, Professor = quadro...).
 */
export default function ViewRoleSwitcher() {
  const params = useParams();
  const activeCourseId = useActiveCourseId();
  const courseId = params?.courseId ? String(params.courseId) : activeCourseId;

  const { isStudentOnly } = useViewRole();
  const { role, scopedRoles, canSwitch, setRole, rolesLoaded, canvasConnected, rolesFeatureEnabled } =
    useRole(courseId);

  // Papel só importa dentro de um curso — e só depois de conhecido: sem o
  // status do Canvas o padrão é o menor privilégio, que não pode virar um selo.
  if (!courseId || !rolesLoaded) return null;

  // Modo granular (ADR-0028, atrás de NEXT_PUBLIC_ROLES_ENABLED=true)
  if (rolesFeatureEnabled) {
    if (!canvasConnected || scopedRoles.length === 0) return null;

    if (!canSwitch) {
      const Icon = ROLE_ICONS[role] ?? GraduationCap;
      const label = ROLE_LABELS[role] ?? role;
      return (
        <span className="topbar-role-badge" title={`Seu papel neste curso: ${label}`}>
          <Icon size={14} strokeWidth={1.8} aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    }

    // Mais de um papel neste curso: escolhe qual visão do curso abrir.
    return (
      <div className="segmented topbar-role-switch" role="radiogroup" aria-label="Papel neste curso">
        {scopedRoles.map((r) => {
          const Icon = ROLE_ICONS[r] ?? GraduationCap;
          const label = ROLE_LABELS[r] ?? r;
          return (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={role === r}
              title={`Ver este curso como ${label}`}
              className={`segmented-btn${role === r ? ' active' : ''}`}
              onClick={() => setRole(r)}
            >
              <Icon size={14} strokeWidth={1.8} aria-hidden="true" />
              <span className="topbar-role-label">{label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  // Modo legado (ADR-0027, comportamento padrão quando ROLES_ENABLED !== 'true'):
  // a visão Professor/Aluno também vale só para este curso.
  if (!canSwitch) {
    // Só afirma "Aluno" quando o Canvas confirmou que a conta é só de aluno.
    if (!isStudentOnly) return null;
    return (
      <span className="topbar-role-badge" title="Seu papel neste curso: Aluno">
        <GraduationCap size={14} strokeWidth={1.8} aria-hidden="true" />
        <span>Aluno</span>
      </span>
    );
  }

  return (
    <div className="segmented topbar-role-switch" role="radiogroup" aria-label="Visão do curso">
      {LEGACY_OPTIONS.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={role === value}
          aria-label={`Visão ${label}`}
          title={`Ver este curso como ${label}`}
          className={`segmented-btn${role === value ? ' active' : ''}`}
          onClick={() => setRole(value)}
        >
          <Icon size={14} strokeWidth={1.8} aria-hidden="true" />
          <span className="topbar-role-label">{label}</span>
        </button>
      ))}
    </div>
  );
}
