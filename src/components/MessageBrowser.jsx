'use client';

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, ChevronsDown, ChevronsUp, ExternalLink, GripVertical, RefreshCw, SquarePen } from 'lucide-react';
import dynamic from 'next/dynamic';
import { MessageFavorites, MessageArchived } from './MessageSections';
import MessageList from './MessageList';
import MessageFilterBar, { EMPTY_MESSAGE_FILTERS, useFilteredConversations } from './MessageFilterBar';
import { useRole } from './ViewRoleProvider';
import { moveKey, orderByKeys } from '@/lib/messageInsights';
import { saveMessageGroupOrder, useMessagePreferences } from '@/lib/messagePreferences';
import { groupConversationsByCourse } from '@/lib/messageGrouping';
import { cacheStatus, useMessagesInboxQuery } from '@/lib/query/canvasQueries';
import { courseMessagesUrl } from '@/lib/canvasLinks';

// Só baixa o painel de Nova mensagem quando o botão é clicado.
const NewMessagePanel = dynamic(() => import('./NewMessagePanel'));

function formatDateTime(timestamp) {
  if (!timestamp) return null;
  try {
    return new Date(timestamp).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' });
  } catch {
    return null;
  }
}

function groupKey(group) {
  return group.course ? String(group.course.id) : 'other';
}

// Courses + conversations are fetched client-side (see /api/canvas/messages)
// with a TanStack Query stale-while-revalidate cache persisted in IndexedDB
// (ADR-0015, faixa `live`) — grouping and the course
// filter both happen client-side too, so switching courses/expanding groups
// never re-hits the Canvas API.
export default function MessageBrowser({ currentUserId, baseUrl, integrations }) {
  // Defaults to "Mensagens diretas" (courseFilter='other', see groupKey())
  // rather than the "Todos os favoritos" empty string — direct messages are
  // the context a professor most often opens this screen to check.
  const [courseFilter, setCourseFilter] = useState('other');
  const [collapsedKeys, setCollapsedKeys] = useState(() => new Set());
  const [composing, setComposing] = useState(false);
  const contextSelectRef = useRef(null);
  const { groupOrder } = useMessagePreferences();
  const [draggedKey, setDraggedKey] = useState(null);
  const [dragOverKey, setDragOverKey] = useState(null);
  const [filters, setFilters] = useState(EMPTY_MESSAGE_FILTERS);
  const { can, rolesFeatureEnabled } = useRole();
  const canUseMessageAI = !rolesFeatureEnabled || can('useMessageAI');

  const inboxQuery = useMessagesInboxQuery();
  const courses = useMemo(() => inboxQuery.data?.courses ?? [], [inboxQuery.data]);
  const conversations = useMemo(() => inboxQuery.data?.conversations ?? [], [inboxQuery.data]);
  const { hasData: hasCache, fetchedAt, stale } = cacheStatus(inboxQuery);
  const loading = inboxQuery.isFetching || (inboxQuery.isPending && !hasCache);
  // Falha parcial (cursos vieram, conversas não — ver a rota) chega com 200,
  // então vem do próprio payload, não de um erro lançado.
  const loadError = inboxQuery.error?.message ?? inboxQuery.data?.loadError ?? null;
  const fetchFresh = () => inboxQuery.refetch();

  // Favorite courses with zero messages don't get a section at all — the
  // select still lists every favorite course, so picking one of those just
  // shows the "nenhuma mensagem" empty state instead of an empty section.
  const filteredConversations = useFilteredConversations(conversations, filters, currentUserId);
  // Ordem arrastada pelo usuário (salva na conta); curso sem posição salva
  // fica depois, na ordem de sempre.
  const groups = useMemo(
    () =>
      orderByKeys(
        groupConversationsByCourse(filteredConversations, courses).filter((g) => g.conversations.length > 0),
        groupOrder,
        groupKey,
      ),
    [filteredConversations, courses, groupOrder],
  );
  // Todas as chaves possíveis (inclusive grupos vazios agora), na ordem atual.
  const allGroupKeys = useMemo(
    () => orderByKeys([...courses.map((c) => String(c.id)), 'other'], groupOrder, (k) => k),
    [courses, groupOrder],
  );
  const visibleGroups = courseFilter ? groups.filter((g) => groupKey(g) === courseFilter) : groups;
  const visibleConversations = useMemo(() => visibleGroups.flatMap((g) => g.conversations), [visibleGroups]);

  // A caixa de Contexto tem a largura do texto escolhido, em qualquer
  // navegador: mede uma cópia invisível da própria caixa com só a opção
  // escolhida (um <select> sem largura fixa tem a largura da maior opção, aqui
  // a única — texto + padding + seta, como o navegador desenha). Mede de novo
  // quando as fontes terminam de carregar.
  useLayoutEffect(() => {
    const select = contextSelectRef.current;
    if (!select) return undefined;
    let cancelled = false;
    const fit = () => {
      if (cancelled || !select.isConnected) return;
      const probe = select.cloneNode(false);
      probe.removeAttribute('id');
      probe.setAttribute('aria-hidden', 'true');
      probe.tabIndex = -1;
      const option = document.createElement('option');
      option.text = select.options[select.selectedIndex]?.text ?? '';
      probe.appendChild(option);
      Object.assign(probe.style, {
        position: 'absolute',
        visibility: 'hidden',
        pointerEvents: 'none',
        width: 'auto',
        minWidth: '0',
        maxWidth: 'none',
        fieldSizing: 'fixed',
      });
      select.parentNode.appendChild(probe);
      const width = Math.ceil(probe.getBoundingClientRect().width) + 2;
      probe.remove();
      if (width > 2) select.style.width = `${width}px`;
    };
    fit();
    document.fonts?.ready.then(fit);
    return () => {
      cancelled = true;
    };
  }, [courseFilter, courses]);

  const canReorder = courseFilter === '' && groups.length > 1;

  function moveGroup(fromKey, toKey) {
    if (!fromKey || !toKey || fromKey === toKey) return;
    saveMessageGroupOrder(moveKey(allGroupKeys, fromKey, toKey));
  }

  // Alt+↑/↓ no título move o grupo (mesmo atalho das abas do curso).
  function handleGroupKeyDown(e, key, index) {
    if (!canReorder || !e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const target = groups[index + (e.key === 'ArrowUp' ? -1 : 1)];
    if (target) moveGroup(key, groupKey(target));
  }

  function toggleGroup(key) {
    setCollapsedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function expandAll() {
    setCollapsedKeys(new Set());
  }

  function collapseAll() {
    setCollapsedKeys(new Set(groups.map(groupKey)));
  }

  // Nothing to show yet at all (no cache, first fetch still in flight) —
  // the filter controls below would be meaningless with an empty list.
  if (loading && !hasCache) {
    return (
      <div className="message-browser">
        <p className="lede">Carregando mensagens…</p>
      </div>
    );
  }

  // Sem cursos favoritos nem conversas ainda: a barra de controles, Nova
  // mensagem e Mensagens arquivadas continuam; só a lista central muda de texto.
  const isEmpty = !loading && courses.length === 0 && conversations.length === 0;

  return (
    <div className="message-browser">
      <div className="browser-controls">
        <div className="provider-select">
          <label htmlFor="course-filter">Contexto</label>
          <select
            id="course-filter"
            ref={contextSelectRef}
            className="context-select"
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
          >
            <option value="">Todos os favoritos</option>
            <option value="other">Mensagens diretas</option>
            {courses.map((course) => (
              <option key={course.id} value={String(course.id)}>
                {course.name}
              </option>
            ))}
          </select>
        </div>
        <div className="browser-controls-actions">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setComposing(true)}
            disabled={courses.length === 0}
            title={courses.length === 0 ? 'Marque um curso como favorito no Canvas para enviar mensagens por aqui' : undefined}
          >
            <SquarePen size={14} strokeWidth={2} aria-hidden="true" />
            Nova mensagem
          </button>
          <div className="segmented" role="group" aria-label="Expandir ou recolher grupos de mensagens">
            <button type="button" className="segmented-btn" onClick={expandAll} title="Expandir tudo">
              <ChevronsDown size={16} strokeWidth={2} aria-hidden="true" />
              Expandir tudo
            </button>
            <button type="button" className="segmented-btn" onClick={collapseAll} title="Recolher tudo">
              <ChevronsUp size={16} strokeWidth={2} aria-hidden="true" />
              Recolher tudo
            </button>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={fetchFresh}
            disabled={loading}
            title="Recarregar mensagens"
          >
            <RefreshCw size={14} strokeWidth={2} aria-hidden="true" />
            {loading ? 'Atualizando…' : 'Recarregar'}
          </button>
        </div>
      </div>

      {!isEmpty && (
        <MessageFilterBar
          conversations={visibleConversations}
          filters={filters}
          onChange={setFilters}
          integrations={integrations}
          canUseMessageAI={canUseMessageAI}
          resultCount={visibleConversations.length}
        />
      )}

      {composing && (
        <NewMessagePanel
          courses={courses}
          defaultCourseId={/^\d+$/.test(courseFilter) ? courseFilter : ''}
          integrations={integrations}
          onClose={() => setComposing(false)}
        />
      )}

      {loadError && (
        <p className="alert alert-error" role="alert">
          {loadError}
        </p>
      )}

      {inboxQuery.data?.truncated && (
        <p className="alert alert-warning" role="status">
          Mostrando apenas as conversas mais recentes (até 300 da caixa de entrada e 300 dos cursos favoritos);
          mensagens mais antigas não foram carregadas. Use o Canvas para ver o histórico completo.
        </p>
      )}

      {isEmpty ? (
        <p className="lede">
          Nenhuma mensagem por aqui ainda. Marque cursos como favoritos/em destaque no Canvas para agrupá-las por curso.
        </p>
      ) : visibleGroups.length === 0 ? (
        <p className="lede">Nenhuma mensagem encontrada.</p>
      ) : (
        visibleGroups.map((group, index) => {
          const key = groupKey(group);
          const collapsed = collapsedKeys.has(key);
          const title = group.course ? group.course.name : 'Mensagens diretas';
          return (
            <section
              className={`message-group${draggedKey === key ? ' is-dragging' : ''}${
                dragOverKey === key && draggedKey && draggedKey !== key ? ' is-drag-over' : ''
              }`}
              key={key}
              onDragOver={(e) => {
                if (!draggedKey) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (dragOverKey !== key) setDragOverKey(key);
              }}
              onDrop={(e) => {
                e.preventDefault();
                moveGroup(draggedKey, key);
                setDraggedKey(null);
                setDragOverKey(null);
              }}
            >
              <div
                className="message-group-header"
                draggable={canReorder}
                onDragStart={(e) => {
                  setDraggedKey(key);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', key);
                }}
                onDragEnd={() => {
                  setDraggedKey(null);
                  setDragOverKey(null);
                }}
              >
                {canReorder && (
                  <span
                    className="message-group-grip"
                    title="Arraste para mudar a ordem (ou Alt + ↑/↓)"
                    aria-hidden="true"
                  >
                    <GripVertical size={16} strokeWidth={2} />
                  </span>
                )}
                <button
                  type="button"
                  className="message-group-toggle"
                  onClick={() => toggleGroup(key)}
                  onKeyDown={(e) => handleGroupKeyDown(e, key, index)}
                  aria-expanded={!collapsed}
                  aria-keyshortcuts={canReorder ? 'Alt+ArrowUp Alt+ArrowDown' : undefined}
                >
                  <span className={`group-chevron${collapsed ? '' : ' expanded'}`} aria-hidden="true">
                    <ChevronRight size={16} strokeWidth={2} />
                  </span>
                  <span className="group-title">{title}</span>
                </button>
                {group.course && (
                  <a
                    href={courseMessagesUrl(baseUrl, group.course.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="external-link-icon"
                    title="Abrir mensagens do curso no Canvas"
                    aria-label="Abrir mensagens do curso no Canvas"
                  >
                    <ExternalLink size={14} strokeWidth={1.8} />
                  </a>
                )}
                <span className={`pending-badge message-group-badge${group.conversations.length ? ' has-pending' : ''}`}>
                  {group.conversations.length}
                </span>
              </div>
              {!collapsed && (
                <div className="message-group-body">
                  {/* Favoritas deste grupo (Mensagens diretas ou o curso), acima da tabela. */}
                  <MessageFavorites
                    conversations={group.conversations}
                    listProps={{ currentUserId, baseUrl, integrations, courseId: group.course?.id ?? null }}
                  />
                  {group.conversations.some((c) => !c.starred) && (
                    <MessageList
                      conversations={group.conversations.filter((c) => !c.starred)}
                      currentUserId={currentUserId}
                      baseUrl={baseUrl}
                      integrations={integrations}
                      courseId={group.course?.id ?? null}
                    />
                  )}
                </div>
              )}
            </section>
          );
        })
      )}

      <MessageArchived
        courseId={/^\d+$/.test(courseFilter) ? courseFilter : null}
        listProps={{
          currentUserId,
          baseUrl,
          integrations,
          courseId: /^\d+$/.test(courseFilter) ? courseFilter : null,
        }}
      />

      <div className="cache-footer">
        <span className="cache-footer-info">
          {fetchedAt
            ? `Carregado em ${formatDateTime(fetchedAt)}${stale ? ' — dados salvos, atualizando em segundo plano…' : ''}`
            : 'Carregando…'}
        </span>
      </div>
    </div>
  );
}
