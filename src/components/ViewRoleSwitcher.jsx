'use client';

import { useParams, usePathname } from 'next/navigation';
import { Eye, GraduationCap, Palette, Presentation, UserCog } from 'lucide-react';
import { useRole, useViewRole } from './ViewRoleProvider';
import { useActiveCourseId } from '@/lib/activeCourseStore';
import { APP_VIEW_ROLE_LABELS } from '@/lib/courseRoles';
import { ROLE_LABELS } from '@/lib/roles/permissions';

// Mesmos ícones por papel da coluna "Meu papel" de /courses.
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
 * Visão do Canvas Tools no Topbar (course-roles.md). O selo (um papel só)
 * aparece apenas em Cursos e Mensagens; o switch (dois papéis), também no
 * Dashboard (`/`) e no Calendário, que mostram os dados da visão ativa. Quem
 * tem os dois papéis (Professor e Aluno) troca a visão aqui — ela vale para a
 * conta inteira; quem tem um papel só vê o selo cravado nele. Numa página de curso em que a pessoa tem um papel só, o selo
 * mostra o papel daquele curso. Cada papel usa o próprio ícone.
 */
export default function ViewRoleSwitcher() {
  const params = useParams();
  const pathname = usePathname();
  const activeCourseId = useActiveCourseId();
  const showsBadge = /^\/(courses|mensagens)(\/|$)/.test(pathname ?? '');
  const showsSwitch = showsBadge || pathname === '/' || pathname === '/calendario';
  const urlCourseId = params?.courseId ? String(params.courseId) : null;

  const { rolesFeatureEnabled: granular } = useViewRole();
  // No modo padrão a lista de /courses é da visão global (o curso expandido
  // segue a mesma visão); no granular continua valendo o curso expandido.
  const courseId = urlCourseId ?? (granular ? activeCourseId : null);

  const { role, scopedRoles, canSwitch, setRole, rolesLoaded, canvasConnected, rolesFeatureEnabled } =
    useRole(courseId);

  // Sem o status do Canvas o padrão é o menor privilégio, que não pode virar um selo.
  if (!showsSwitch || !rolesLoaded) return null;
  if (rolesFeatureEnabled && !courseId) return null;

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

  // Modo padrão: visão Professor/Aluno da conta (ADR-0034).
  if (!canvasConnected) return null;
  if (!canSwitch) {
    if (!showsBadge) return null;
    const option = LEGACY_OPTIONS.find((o) => o.value === role) ?? LEGACY_OPTIONS[1];
    const Icon = option.Icon;
    return (
      <span
        className="topbar-role-badge"
        title={urlCourseId ? `Seu papel neste curso: ${option.label}` : `Sua visão do Canvas Tools: ${option.label}`}
      >
        <Icon size={14} strokeWidth={1.8} aria-hidden="true" />
        <span>{option.label}</span>
      </span>
    );
  }

  return (
    <div className="segmented topbar-role-switch" role="radiogroup" aria-label="Visão do Canvas Tools">
      {LEGACY_OPTIONS.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={role === value}
          aria-label={`Visão ${label}`}
          title={`Ver o Canvas Tools como ${label}`}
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
