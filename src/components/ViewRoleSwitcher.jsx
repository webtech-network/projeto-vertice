'use client';

import { useMemo } from 'react';
import { useParams } from 'next/navigation';
import { GraduationCap, Presentation, Shield } from 'lucide-react';
import { useRole, useViewRole } from './ViewRoleProvider';
import { useWorkspaceScope } from './WorkspaceScopeProvider';
import { BASE_WORKSPACE_ID } from '@/lib/workspaces/workspacesRepo';
import { APP_VIEW_ROLE_LABELS } from '@/lib/courseRoles';
import { ROLE_LABELS } from '@/lib/roles/permissions';

const LEGACY_OPTIONS = [
  { value: 'teacher', label: APP_VIEW_ROLE_LABELS.teacher, Icon: Presentation },
  { value: 'student', label: APP_VIEW_ROLE_LABELS.student, Icon: GraduationCap },
];

export default function ViewRoleSwitcher() {
  const params = useParams();
  const courseId = params?.courseId ? String(params.courseId) : null;
  const { activeWorkspaceId, getVisibleResourceIds } = useWorkspaceScope();
  const workspaceCourseIds = useMemo(() => {
    if (courseId || activeWorkspaceId === BASE_WORKSPACE_ID) return null;
    const ids = getVisibleResourceIds('course');
    return ids ? Array.from(ids) : null;
  }, [courseId, activeWorkspaceId, getVisibleResourceIds]);

  const { viewRole, setViewRole, canSwitchRole } = useViewRole();
  const {
    role,
    scopedRoles,
    canSwitch,
    setRole,
    rolesLoaded,
    canvasConnected,
    rolesFeatureEnabled,
  } = useRole(courseId, workspaceCourseIds);

  // Modo granular (ADR-0028, atrás de NEXT_PUBLIC_ROLES_ENABLED=true)
  if (rolesFeatureEnabled) {
    if (!rolesLoaded || !canvasConnected || scopedRoles.length === 0) {
      return null;
    }

    if (!canSwitch) {
      return (
        <span
          className="topbar-role-badge"
          title={`Papel ativo no Canvas: ${ROLE_LABELS[role] ?? role}`}
        >
          <Shield size={14} strokeWidth={1.8} aria-hidden="true" />
          <span>{ROLE_LABELS[role] ?? role}</span>
        </span>
      );
    }

    return (
      <label className="topbar-role-badge" title={courseId ? 'Alternar papel neste curso' : 'Alternar papel ativo'}>
        <Shield size={14} strokeWidth={1.8} aria-hidden="true" />
        <select
          aria-label={courseId ? 'Papel neste curso' : 'Papel ativo'}
          value={role}
          onChange={(e) => setRole(e.target.value)}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'inherit',
            font: 'inherit',
            cursor: 'pointer',
            padding: 0,
            outline: 'none',
          }}
        >
          {scopedRoles.map((r) => (
            <option key={r} value={r} style={{ color: 'var(--fg)', background: 'var(--bg)' }}>
              {ROLE_LABELS[r] ?? r}
            </option>
          ))}
        </select>
      </label>
    );
  }

  // Modo legado (ADR-0027, comportamento padrão quando ROLES_ENABLED !== 'true')
  if (!canSwitchRole) {
    return (
      <span
        className="topbar-role-badge"
        title="Sua conta no Canvas possui apenas matrícula de aluno"
      >
        <GraduationCap size={14} strokeWidth={1.8} aria-hidden="true" />
        <span>Aluno</span>
      </span>
    );
  }

  return (
    <div className="segmented topbar-role-switch" role="radiogroup" aria-label="Visão da interface">
      {LEGACY_OPTIONS.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={viewRole === value}
          aria-label={`Visão ${label}`}
          title={`Alternar para visão ${label}`}
          className={`segmented-btn${viewRole === value ? ' active' : ''}`}
          onClick={() => setViewRole(value)}
        >
          <Icon size={14} strokeWidth={1.8} aria-hidden="true" />
          <span className="topbar-role-label">{label}</span>
        </button>
      ))}
    </div>
  );
}
