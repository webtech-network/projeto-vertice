'use client';

import { createContext, useContext, useCallback, useEffect, useRef, useState } from 'react';
import {
  BASE_WORKSPACE_ID,
  BASE_WORKSPACE,
  listAllLinks,
  createWorkspace as repoCreateWorkspace,
  updateWorkspace as repoUpdateWorkspace,
  deleteWorkspace as repoDeleteWorkspace,
  setResourceWorkspaces as repoSetResourceWorkspaces,
  setWorkspaceResources as repoSetWorkspaceResources,
  hasWorkspaceWithName,
  toApp as workspaceToApp,
} from '@/lib/workspaces/workspacesRepo';
import {
  getActiveWorkspaceIds,
  setActiveWorkspaceIds as persistActiveWorkspaceIds,
  normalizeWorkspaceIds,
} from '@/lib/workspaces/activeWorkspacePreference';
import { useRealtimeTable } from '@/lib/realtime/useRealtimeTable';
import { ensureUiPreferencesSynced } from './UiPreferencesSync';
import {
  fetchActiveLinks,
  fetchWorkspaces,
  localDataKeys,
  mirrorLocalCache,
  readLocalCache,
  useRevalidateOnReturn,
} from '@/lib/query/localData';

const WorkspaceScopeContext = createContext(null);

/**
 * Insere ou atualiza um workspace na lista pelo `id`, evitando duplicatas
 * quando a criação local e o evento Realtime `INSERT` chegam juntos.
 */
function upsertWorkspace(list, workspace) {
  if (workspace.deletedAt) return list.filter((w) => w.id !== workspace.id);
  const exists = list.some((w) => w.id === workspace.id);
  return exists ? list.map((w) => (w.id === workspace.id ? workspace : w)) : [...list, workspace];
}

// Mounted in (dashboard)/layout.jsx (not a single page, unlike
// TasksProvider) — the workspace switcher lives in Topbar.jsx, and the
// scope filter needs to reach every dashboard route without remounting on
// client-side navigation between them.
//
// Fase 1: workspacesRepo.js agora lê/escreve direto no Postgres (RLS-scoped)
// — a sincronização via Google Drive (scheduleWorkspacesSync/
// flushWorkspacesSyncNow) foi removida daqui pelo mesmo motivo de
// TasksProvider.jsx: o Postgres já é a fonte autoritativa por si só.
export function WorkspaceScopeProvider({ children }) {
  const [workspaces, setWorkspaces] = useState([BASE_WORKSPACE]);
  const [links, setLinks] = useState([]);
  // Starts at Base on the server and on first client render (SSR-safe, same
  // reasoning as tasksViewPreferences.js) — the real localStorage value is
  // read only after mount, in the effect below.
  // Seleção múltipla (ADR-0021): lista; `activeWorkspaceId` (abaixo) é o primeiro.
  const [rawActiveIds, setRawActiveIds] = useState([BASE_WORKSPACE_ID]);
  const [loading, setLoading] = useState(true);

  const applyFresh = useCallback((ws, ls) => {
    setWorkspaces(ws);
    setLinks(ls);
    setLoading(false);
  }, []);

  const hydrate = useCallback(async () => {
    const [ws, ls] = await Promise.all([fetchWorkspaces(), fetchActiveLinks()]);
    applyFresh(ws, ls);
  }, [applyFresh]);

  // Cache local (ADR-0017): pinta com os ambientes/vínculos da última visita
  // — o filtro de ambiente já vale na primeira pintura — e o Postgres
  // revalida em seguida. O cache nunca sobrescreve a resposta fresca.
  useEffect(() => {
    let cancelled = false;
    let freshArrived = false;
    Promise.all([readLocalCache(localDataKeys.workspaces), readLocalCache(localDataKeys.workspaceLinks)]).then(
      ([ws, ls]) => {
        if (cancelled || freshArrived || !ws || !ls) return;
        setWorkspaces(ws);
        setLinks(ls);
        setLoading(false);
      },
    );
    // Flag e estado no mesmo callback: a leitura do cache não pode cair entre
    // os dois e sobrescrever o dado fresco.
    Promise.all([fetchWorkspaces(), fetchActiveLinks()])
      .then(([ws, ls]) => {
        freshArrived = true;
        if (!cancelled) applyFresh(ws, ls);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    setRawActiveIds(getActiveWorkspaceIds());
    return () => {
      cancelled = true;
    };
  }, [applyFresh]);

  // Espelho no cache, só depois da primeira hidratação (cache ou Postgres).
  useEffect(() => {
    if (!loading) mirrorLocalCache(localDataKeys.workspaces, workspaces);
  }, [loading, workspaces]);
  useEffect(() => {
    if (!loading) mirrorLocalCache(localDataKeys.workspaceLinks, links);
  }, [loading, links]);

  // Lacuna do Realtime (canal desconectado enquanto a aba dormia/sem rede).
  useRevalidateOnReturn(hydrate);

  // Fase 2 (sincronização entre dispositivos) — ver o mesmo padrão/racional
  // em TasksProvider.jsx (promise memoizada em vez de evento, pra não
  // depender da ordem de mount entre este provider e o componente
  // UiPreferencesSync no layout).
  useEffect(() => {
    let cancelled = false;
    ensureUiPreferencesSynced().then(() => {
      if (!cancelled) setRawActiveIds(getActiveWorkspaceIds());
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const refetchLinks = useCallback(async () => {
    try {
      const freshLinks = await listAllLinks();
      setLinks(freshLinks.filter((l) => !l.deletedAt));
    } catch {
      // mantém estado atual em caso de erro transitório
    }
  }, []);

  // Realtime — sincronização multi-dispositivo ao vivo (Fase 2). `links` é
  // um dado derivado (projects.workspace_id + course_workspace_links), não
  // uma tabela própria — em vez de reconciliar linha a linha, qualquer
  // mudança relevante nas duas fontes só dispara um refetch completo, o
  // mesmo padrão que setResourceWorkspaces/setWorkspaceResources acima já
  // usam depois de escrever.
  useRealtimeTable('workspaces', {
    onInsert: (row) => setWorkspaces((prev) => upsertWorkspace(prev, workspaceToApp(row))),
    onUpdate: (row) => {
      const workspace = workspaceToApp(row);
      if (workspace.deletedAt) {
        setWorkspaces((prev) => prev.filter((w) => w.id !== workspace.id));
        if (rawActiveIds.includes(workspace.id)) setActiveWorkspaceIds(rawActiveIds.filter((id) => id !== workspace.id));
      } else {
        setWorkspaces((prev) => prev.map((w) => (w.id === workspace.id ? workspace : w)));
      }
    },
  });
  useRealtimeTable('projects', { onInsert: refetchLinks, onUpdate: refetchLinks });
  useRealtimeTable('course_workspace_links', {
    onInsert: refetchLinks,
    onUpdate: refetchLinks,
    onDelete: refetchLinks,
  });

  // Defends against the active workspace having been deleted on another
  // device and the tombstone arriving via sync — falls back to Base rather
  // than pointing at a workspace that no longer exists.
  // Ids que ainda existem (um apagado em outro dispositivo some da seleção);
  // vazio cai para Base.
  const activeWorkspaceIds = normalizeWorkspaceIds(
    rawActiveIds.filter((id) => id === BASE_WORKSPACE_ID || workspaces.some((w) => w.id === id)),
  );
  const activeWorkspaceId = activeWorkspaceIds[0];
  // Com vários marcados, `name` junta os nomes (telas que mostram "o workspace
  // ativo" continuam funcionando sem mudar); `id` é o do primeiro.
  const activeWorkspace = (() => {
    const selected = activeWorkspaceIds.map((id) => workspaces.find((w) => w.id === id) || BASE_WORKSPACE);
    return selected.length > 1
      ? { ...selected[0], name: selected.map((w) => w.name).join(', ') }
      : selected[0];
  })();

  useEffect(() => {
    const root = document.documentElement;
    const hex = activeWorkspace?.color;
    if (typeof hex === 'string' && /^#[0-9a-f]{6}$/i.test(hex)) {
      const linearize = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      const r = linearize(parseInt(hex.slice(1, 3), 16) / 255);
      const g = linearize(parseInt(hex.slice(3, 5), 16) / 255);
      const b = linearize(parseInt(hex.slice(5, 7), 16) / 255);
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      root.style.setProperty('--ws-accent', hex);
      root.style.setProperty('--ws-accent-fg', lum > 0.179 ? '#111315' : '#ffffff');
    } else {
      root.style.removeProperty('--ws-accent');
      root.style.removeProperty('--ws-accent-fg');
    }
    return () => {
      root.style.removeProperty('--ws-accent');
      root.style.removeProperty('--ws-accent-fg');
    };
  }, [activeWorkspace?.color]);

  const setActiveWorkspaceIds = useCallback((ids) => {
    const normalized = normalizeWorkspaceIds(ids);
    persistActiveWorkspaceIds(normalized);
    setRawActiveIds(normalized);
  }, []);

  const setActiveWorkspaceId = useCallback((id) => setActiveWorkspaceIds([id]), [setActiveWorkspaceIds]);

  // Liga/desliga um workspace na seleção (clique no dropdown). Base é exclusiva:
  // marcar Base limpa o resto; marcar outro tira Base; esvaziar volta a Base.
  const toggleActiveWorkspace = useCallback(
    (id) => {
      if (id === BASE_WORKSPACE_ID) return setActiveWorkspaceIds([BASE_WORKSPACE_ID]);
      const current = rawActiveIds.filter((x) => x !== BASE_WORKSPACE_ID);
      setActiveWorkspaceIds(current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
    },
    [rawActiveIds, setActiveWorkspaceIds],
  );

  // Chrome-tab-style numbered switching — Alt+1..9 jumps straight to the
  // workspace at that position in `workspaces` (Base is always #1, the rest
  // follow listWorkspaces()'s created_at order; see the same numbering in
  // WorkspaceSwitcher.jsx's list). Alt (not Ctrl/Cmd) on purpose: Ctrl/Cmd+digit
  // is already reserved by the real browser for switching *its own* tabs and
  // never reaches page JS. Skipped while typing in an editable element so it
  // doesn't fight with entering a number into a form field.
  //
  // Reads e.code, not e.key — on macOS, holding Option (the physical Alt key)
  // remaps e.key to a special character per the active keyboard layout
  // (Option+1 on a US layout produces "¡", not "1"), so a Number(e.key) check
  // never matched there (bug found live in Chrome/macOS). e.code reports the
  // physical key ("Digit1".."Digit9") regardless of modifiers/layout.
  useEffect(() => {
    function handleKeyDown(e) {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const match = /^Digit([1-9])$/.exec(e.code);
      if (!match) return;
      const target = e.target;
      const isEditable =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable;
      if (isEditable) return;
      const workspace = workspaces[Number(match[1]) - 1];
      if (!workspace) return;
      e.preventDefault();
      setActiveWorkspaceId(workspace.id);
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [workspaces, setActiveWorkspaceId]);

  const addWorkspace = useCallback(
    async ({ name, color = null }) => {
      if (hasWorkspaceWithName(workspaces, name)) {
        throw new Error('Já existe um workspace com esse nome.');
      }
      const workspace = await repoCreateWorkspace({ name, color });
      setWorkspaces((prev) => upsertWorkspace(prev, workspace));
      return workspace;
    },
    [workspaces],
  );

  const editWorkspace = useCallback(
    async (id, patch) => {
      if ('name' in patch && hasWorkspaceWithName(workspaces, patch.name, id)) {
        throw new Error('Já existe um workspace com esse nome.');
      }
      const workspace = await repoUpdateWorkspace(id, patch);
      if (workspace) {
        setWorkspaces((prev) => prev.map((w) => (w.id === id ? workspace : w)));
      }
      return workspace;
    },
    [workspaces],
  );

  const removeWorkspace = useCallback(
    async (id) => {
      await repoDeleteWorkspace(id);
      setWorkspaces((prev) => prev.filter((w) => w.id !== id));
      if (activeWorkspaceIds.includes(id)) setActiveWorkspaceIds(activeWorkspaceIds.filter((x) => x !== id));
    },
    [activeWorkspaceIds, setActiveWorkspaceIds],
  );

  const getWorkspaceIdsForResource = useCallback(
    (resourceType, resourceId) => {
      const id = String(resourceId);
      return links.filter((l) => l.resourceType === resourceType && l.resourceId === id).map((l) => l.workspaceId);
    },
    [links],
  );

  const setResourceWorkspaces = useCallback(async (resourceType, resourceId, workspaceIds) => {
    await repoSetResourceWorkspaces(resourceType, resourceId, workspaceIds);
    const freshLinks = await listAllLinks();
    setLinks(freshLinks.filter((l) => !l.deletedAt));
  }, []);

  // The mirror image of getWorkspaceIdsForResource/setResourceWorkspaces
  // above — backs WorkspaceEditModal.jsx's tabbed picker, which manages
  // membership from a single workspace's side (all its projects, all its
  // courses) rather than one resource at a time.
  const getResourceIdsForWorkspace = useCallback(
    (workspaceId, resourceType) =>
      links.filter((l) => l.workspaceId === workspaceId && l.resourceType === resourceType).map((l) => l.resourceId),
    [links],
  );

  const setWorkspaceResourceIds = useCallback(async (workspaceId, resourceType, resourceIds) => {
    await repoSetWorkspaceResources(workspaceId, resourceType, resourceIds);
    const freshLinks = await listAllLinks();
    setLinks(freshLinks.filter((l) => !l.deletedAt));
  }, []);

  // The central scope-filtering helper — `null` means "no filter" (Base
  // active), otherwise a Set of resourceIds linked to the active workspace.
  // KanbanBoard.jsx/EisenhowerMatrix.jsx/TaskTable.jsx and CourseBrowser.jsx
  // all call this the same way.
  const getVisibleResourceIds = useCallback(
    (resourceType) => {
      if (activeWorkspaceId === BASE_WORKSPACE_ID) return null;
      // União dos workspaces marcados (ADR-0021).
      return new Set(
        links
          .filter((l) => l.resourceType === resourceType && activeWorkspaceIds.includes(l.workspaceId))
          .map((l) => l.resourceId),
      );
    },
    // activeWorkspaceIds é recriado a cada render; a chave textual mantém o callback estável.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [links, activeWorkspaceId, activeWorkspaceIds.join('|')],
  );

  const value = {
    workspaces,
    links,
    activeWorkspaceId,
    activeWorkspaceIds,
    activeWorkspace,
    setActiveWorkspaceId,
    setActiveWorkspaceIds,
    toggleActiveWorkspace,
    addWorkspace,
    editWorkspace,
    removeWorkspace,
    getWorkspaceIdsForResource,
    setResourceWorkspaces,
    getResourceIdsForWorkspace,
    setWorkspaceResourceIds,
    getVisibleResourceIds,
    loading,
  };

  return <WorkspaceScopeContext.Provider value={value}>{children}</WorkspaceScopeContext.Provider>;
}

export function useWorkspaceScope() {
  return useContext(WorkspaceScopeContext);
}
