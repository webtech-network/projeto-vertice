'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Plus, Settings2, Check } from 'lucide-react';
import { useWorkspaceScope } from './WorkspaceScopeProvider';
import WorkspaceFormModal from './WorkspaceFormModal';
import WorkspaceEditModal from './WorkspaceEditModal';
import WorkspaceManagerModal from './WorkspaceManagerModal';

// Global workspace filter selector — same click-outside/Escape-to-close
// popover pattern as UserMenu.jsx/SyncStatusIndicator.jsx, its neighbors in
// Topbar.jsx. Selecting workspaces here is what every scope-aware screen
// (Tarefas, Cursos/Atividades, Notas de curso) filters by. Seleção múltipla
// (ADR-0021): cada clique liga/desliga um workspace e o menu continua aberto;
// Base é exclusiva.
export default function WorkspaceSwitcher() {
  const { workspaces, activeWorkspace, activeWorkspaceIds, toggleActiveWorkspace, loading } = useWorkspaceScope();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editingWorkspace, setEditingWorkspace] = useState(null);
  const [managing, setManaging] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) setOpen(false);
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (loading) return null;

  // Same position-based numbering WorkspaceScopeProvider.jsx's Alt+1..9
  // handler uses — only the first 9 workspaces get a shortcut/badge, same
  // ceiling as Chrome's own numbered-tab shortcuts.
  const activeIndex = workspaces.findIndex((w) => w.id === activeWorkspace.id);
  const multi = activeWorkspaceIds.length > 1;

  return (
    <div className="workspace-switcher" ref={containerRef}>
      <button
        type="button"
        className="workspace-switcher-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={
          multi
            ? `Workspaces ativos: ${activeWorkspace.name}`
            : activeIndex >= 0 && activeIndex < 9
              ? `Workspace ativo (Alt+${activeIndex + 1})`
              : 'Workspace ativo'
        }
      >
        <span
          className="tasks-projects-color-dot"
          style={{ backgroundColor: activeWorkspace.color || 'var(--ds-text-soft)' }}
          aria-hidden="true"
        />
        <span className="workspace-switcher-label">
          {multi ? `${activeWorkspaceIds.length} workspaces` : activeWorkspace.name}
        </span>
        <ChevronDown size={14} strokeWidth={1.8} />
      </button>

      {open && (
        <div className="workspace-switcher-popover" role="menu" aria-label="Workspaces ativos">
          <ul className="workspace-switcher-list">
            {workspaces.map((workspace, index) => {
              const selected = activeWorkspaceIds.includes(workspace.id);
              return (
                <li key={workspace.id}>
                  <button
                    type="button"
                    className={`workspace-switcher-item${selected ? ' active' : ''}`}
                    role="menuitemcheckbox"
                    aria-checked={selected}
                    title={index < 9 ? `Alt+${index + 1}` : undefined}
                    onClick={() => toggleActiveWorkspace(workspace.id)}
                  >
                    {index < 9 && <span className="workspace-switcher-number">{index + 1}</span>}
                    <span
                      className="tasks-projects-color-dot"
                      style={{ backgroundColor: workspace.color || 'var(--ds-text-soft)' }}
                      aria-hidden="true"
                    />
                    {workspace.name}
                    {selected && <Check size={14} strokeWidth={2.2} />}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="workspace-switcher-actions">
            <button
              type="button"
              className="user-menu-item"
              role="menuitem"
              onClick={() => {
                setCreating(true);
                setOpen(false);
              }}
            >
              <Plus size={15} strokeWidth={1.8} aria-hidden="true" /> Novo workspace
            </button>
            <button
              type="button"
              className="user-menu-item"
              role="menuitem"
              onClick={() => {
                setManaging(true);
                setOpen(false);
              }}
            >
              <Settings2 size={15} strokeWidth={1.8} aria-hidden="true" /> Gerenciar workspaces
            </button>
          </div>
        </div>
      )}

      {creating && (
        <WorkspaceFormModal
          onClose={() => setCreating(false)}
          onCreated={(created) => {
            setCreating(false);
            setEditingWorkspace(created);
          }}
        />
      )}
      {editingWorkspace && <WorkspaceEditModal workspace={editingWorkspace} onClose={() => setEditingWorkspace(null)} />}
      {managing && <WorkspaceManagerModal onClose={() => setManaging(false)} />}
    </div>
  );
}
