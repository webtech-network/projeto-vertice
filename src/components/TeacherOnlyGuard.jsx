'use client';

import Link from 'next/link';
import { Presentation, ShieldAlert } from 'lucide-react';
import { can as canRole, ROLE_LABELS } from '@/lib/roles/permissions';
import { useRole, useViewRole } from './ViewRoleProvider';

export default function TeacherOnlyGuard({ courseId, action = 'editQuizzes', children }) {
  const { isStudentView, canSwitchRole, setViewRole, rolesLoaded } = useViewRole();
  const { can, scopedRoles, setRole, canvasConnected, statusError, refetchStatus, rolesFeatureEnabled } = useRole(
    courseId ?? null,
  );

  // Enquanto os papéis não carregam, nada de docente é montado.
  if (!rolesLoaded) {
    return (
      <main className="page">
        <p className="lede" role="status">Verificando permissões…</p>
      </main>
    );
  }

  if (rolesFeatureEnabled) {
    if (statusError) {
      return (
        <main className="page">
          <div className="empty-state" style={{ padding: '2.5rem 1.5rem' }}>
            <ShieldAlert
              size={32}
              strokeWidth={1.6}
              aria-hidden="true"
              style={{ color: 'var(--ds-warning)', marginBottom: '0.75rem' }}
            />
            <h1 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>
              Não foi possível verificar suas permissões
            </h1>
            <p className="lede" style={{ maxWidth: '42ch', margin: '0 auto 1.25rem' }}>
              Houve uma falha temporária ao consultar o status da sua conta no Canvas. Tente novamente.
            </p>
            <button type="button" className="btn btn-primary" onClick={() => refetchStatus?.()}>
              Tentar novamente
            </button>
          </div>
        </main>
      );
    }

    if (!canvasConnected) {
      return (
        <main className="page">
          <div className="empty-state" style={{ padding: '2.5rem 1.5rem' }}>
            <ShieldAlert
              size={32}
              strokeWidth={1.6}
              aria-hidden="true"
              style={{ color: 'var(--ds-warning)', marginBottom: '0.75rem' }}
            />
            <h1 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>
              Conexão com o Canvas necessária
            </h1>
            <p className="lede" style={{ maxWidth: '42ch', margin: '0 auto 1.25rem' }}>
              Conecte sua conta do Canvas para acessar ferramentas de cursos, quizzes e geração de questões.
            </p>
            <a href="/api/auth/login?connect=1" className="btn btn-primary">
              Conectar ao Canvas
            </a>
          </div>
        </main>
      );
    }

    if (can(action)) {
      return children;
    }

    const teacherRole = scopedRoles.find((r) => canRole(r, action, { enabled: true }));

    return (
      <main className="page">
        <div className="empty-state" style={{ padding: '2.5rem 1.5rem' }}>
          <ShieldAlert
            size={32}
            strokeWidth={1.6}
            aria-hidden="true"
            style={{ color: 'var(--ds-warning)', marginBottom: '0.75rem' }}
          />
          <h1 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>
            Permissão restrita ao papel docente
          </h1>
          <p className="lede" style={{ maxWidth: '42ch', margin: '0 auto 1.25rem' }}>
            Seu papel ativo atual não tem permissão para esta ferramenta (correção, importação de questões ou geração por IA).
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            {teacherRole && (
              <button type="button" className="btn btn-primary" onClick={() => setRole(teacherRole)}>
                <Presentation size={16} strokeWidth={1.8} aria-hidden="true" />
                Alternar para {ROLE_LABELS[teacherRole] || teacherRole}
              </button>
            )}
            <Link href={courseId ? `/courses/${courseId}?tab=atividades` : '/courses'} className="btn btn-secondary">
              {courseId ? 'Voltar ao curso' : 'Voltar aos cursos'}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!isStudentView) {
    return children;
  }

  return (
    <main className="page">
      <div className="empty-state" style={{ padding: '2.5rem 1.5rem' }}>
        <ShieldAlert
          size={32}
          strokeWidth={1.6}
          aria-hidden="true"
          style={{ color: 'var(--ds-warning)', marginBottom: '0.75rem' }}
        />
        <h1 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>
          Área exclusiva da Visão Professor
        </h1>
        <p className="lede" style={{ maxWidth: '42ch', margin: '0 auto 1.25rem' }}>
          Esta ferramenta é destinada ao gerenciamento docente (correção, importação de questões ou avaliação por pares).
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          {canSwitchRole && (
            <button type="button" className="btn btn-primary" onClick={() => setViewRole('teacher')}>
              <Presentation size={16} strokeWidth={1.8} aria-hidden="true" />
              Alternar para Visão Professor
            </button>
          )}
          <Link href={courseId ? `/courses/${courseId}?tab=atividades` : '/courses'} className="btn btn-secondary">
            {courseId ? 'Voltar ao curso' : 'Voltar aos cursos'}
          </Link>
        </div>
      </div>
    </main>
  );
}
