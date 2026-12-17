'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, FileText, MessageSquarePlus } from 'lucide-react';
import SortIcon from './SortIcon';

function formatDateTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return '—';
  }
}

function formatSize(bytes) {
  if (bytes == null) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Aba "Arquivos" do curso, para todos os papéis. O Canvas lista arquivos sem
// ordem de envio; aqui a ordem padrão é a cronológica do envio ao Canvas
// (`created_at`), do mais recente ao mais antigo, trocável pelo dropdown ou
// clicando nos cabeçalhos. Busca por nome. A tabela segue o mesmo padrão
// visual de AssignmentsTable (controles em .browser-controls, cabeçalhos
// ordenáveis com SortIcon, coluna de ícone, nome com link externo ao lado e
// coluna "Ações"). Racional: specs/decisions/0023-ordem-cronologica-no-curso.md.
const PAGE_SIZE = 50;

const SORTERS = {
  name: (f) => f.display_name?.toLowerCase() ?? '',
  date: (f) => (f.created_at ? new Date(f.created_at).getTime() : 0),
  size: (f) => f.size ?? -1,
};

// `onMessage` (visão de aluno): ação "Mensagem ao professor" igual à de Atividades.
export default function CourseFiles({ courseId, files, baseUrl, onMessage, focusFileId = null }) {
  const [sort, setSort] = useState({ key: 'date', direction: 'desc' });
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE_SIZE); // renderiza em lotes, como MessageList

  useEffect(() => {
    setShown(PAGE_SIZE);
  }, [courseId, query, sort.key, sort.direction]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    const getValue = SORTERS[sort.key];
    const sign = sort.direction === 'asc' ? 1 : -1;
    return files
      .filter((f) => !term || f.display_name?.toLowerCase().includes(term))
      .sort((a, b) => {
        const va = getValue(a);
        const vb = getValue(b);
        if (va < vb) return -1 * sign;
        if (va > vb) return 1 * sign;
        return 0;
      });
  }, [files, sort, query]);

  // Rola até o arquivo pedido uma vez só: buscar, ordenar ou recarregar a
  // lista depois não pode puxar a página de volta.
  const focusedRef = useRef(null);
  useEffect(() => {
    if (focusFileId == null || focusedRef.current === String(focusFileId)) return;
    const idx = visible.findIndex((f) => String(f.id) === String(focusFileId));
    if (idx < 0) return;
    focusedRef.current = String(focusFileId);
    setShown((n) => Math.max(n, idx + 1));
    requestAnimationFrame(() => {
      document
        .querySelector(`[data-file-row="${focusFileId}"]`)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  }, [focusFileId, visible]);

  function toggleSort(key) {
    setSort((prev) => {
      if (prev.key !== key) return { key, direction: key === 'date' ? 'desc' : 'asc' };
      return { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' };
    });
  }

  function sortAria(key) {
    if (sort.key !== key) return 'none';
    return sort.direction === 'asc' ? 'ascending' : 'descending';
  }

  if (files.length === 0) {
    return <p className="lede">Nenhum arquivo enviado neste curso ainda.</p>;
  }

  return (
    <>
      <div className="browser-controls">
        <input
          type="search"
          className="search-input"
          placeholder="Buscar arquivo por nome..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Buscar arquivo por nome"
        />
        <select
          className="group-select"
          value={sort.key === 'date' ? sort.direction : ''}
          onChange={(e) => setSort({ key: 'date', direction: e.target.value })}
          aria-label="Ordem de envio"
        >
          {sort.key !== 'date' && (
            <option value="" disabled>
              Ordenado por coluna
            </option>
          )}
          <option value="desc">Mais recente</option>
          <option value="asc">Mais antigo</option>
        </select>
      </div>

      {visible.length === 0 ? (
        <p className="lede">Nenhum arquivo encontrado com essa busca.</p>
      ) : (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th className="status-cell">
                  <span className="sr-only">Tipo</span>
                </th>
                <th aria-sort={sortAria('name')}>
                  <button type="button" className="th-sort-btn" onClick={() => toggleSort('name')}>
                    Arquivo
                    <SortIcon direction={sort.key === 'name' ? sort.direction : null} />
                  </button>
                </th>
                <th className="th-center" aria-sort={sortAria('date')}>
                  <button type="button" className="th-sort-btn" onClick={() => toggleSort('date')}>
                    Enviado em
                    <SortIcon direction={sort.key === 'date' ? sort.direction : null} />
                  </button>
                </th>
                <th className="th-center" aria-sort={sortAria('size')}>
                  <button type="button" className="th-sort-btn" onClick={() => toggleSort('size')}>
                    Tamanho
                    <SortIcon direction={sort.key === 'size' ? sort.direction : null} />
                  </button>
                </th>
                <th className={`th-actions${onMessage ? ' is-centered' : ''}`}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {visible.slice(0, shown).map((file) => {
                const fileUrl = baseUrl ? `${baseUrl}/courses/${courseId}/files/${file.id}` : null;
                const focused = focusFileId != null && String(file.id) === String(focusFileId);
                return (
                  <tr key={file.id} data-file-row={file.id} className={focused ? 'is-focused-row' : undefined}>
                    <td className="status-cell">
                      <FileText size={16} strokeWidth={1.8} aria-hidden="true" />
                    </td>
                    <td className="course-name-cell">
                      {file.display_name}
                      {fileUrl && (
                        <a
                          href={fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="external-link-icon"
                          title="Abrir arquivo no Canvas"
                          aria-label="Abrir arquivo no Canvas"
                        >
                          <ExternalLink size={14} strokeWidth={1.8} />
                        </a>
                      )}
                    </td>
                    <td className="pending-cell">{formatDateTime(file.created_at)}</td>
                    <td className="pending-cell">{formatSize(file.size)}</td>
                    <td className={`actions-cell${onMessage ? ' is-centered' : ''}`}>
                      {fileUrl && (
                        <a
                          href={fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-primary btn-icon"
                          title="Abrir arquivo no Canvas"
                          aria-label="Abrir arquivo no Canvas"
                        >
                          <ExternalLink size={18} strokeWidth={1.8} />
                        </a>
                      )}
                      {onMessage && (
                        <button
                          type="button"
                          className="btn btn-primary btn-icon"
                          title="Mensagem ao professor"
                          aria-label="Mensagem ao professor"
                          onClick={() => onMessage(file)}
                        >
                          <MessageSquarePlus size={18} strokeWidth={1.8} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {visible.length > shown && (
        <div className="load-more">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShown((n) => n + PAGE_SIZE)}>
            Mostrar mais ({visible.length - shown} restantes)
          </button>
        </div>
      )}
    </>
  );
}
