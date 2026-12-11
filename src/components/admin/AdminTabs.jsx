'use client';

import { useEffect, useState } from 'react';
import AdminUsers from './AdminUsers';
import AdminEmailSettings from './AdminEmailSettings';
import AdminMessages from './AdminMessages';

const TABS = [
  { key: 'usuarios', label: 'Usuários', Panel: AdminUsers },
  { key: 'configuracoes', label: 'Configurações', Panel: AdminEmailSettings },
  { key: 'mensagens', label: 'Mensagens', Panel: AdminMessages },
];

const fromHash = () => TABS.find((t) => `#${t.key}` === window.location.hash)?.key ?? 'usuarios';

export default function AdminTabs({ adminId }) {
  // null até ler o hash (só existe no cliente).
  const [tab, setTab] = useState(null);
  // Abas já abertas continuam montadas, para não perder o que foi digitado.
  const [visited, setVisited] = useState([]);

  useEffect(() => {
    const sync = () => setTab(fromHash());
    sync();
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  useEffect(() => {
    if (tab) setVisited((prev) => (prev.includes(tab) ? prev : [...prev, tab]));
  }, [tab]);

  function select(key) {
    window.location.hash = key;
    setTab(key);
  }

  // Padrão ARIA de abas: setas, Home e End movem a seleção.
  function handleKeyDown(event) {
    const index = TABS.findIndex((t) => t.key === tab);
    const next = {
      ArrowRight: (index + 1) % TABS.length,
      ArrowLeft: (index - 1 + TABS.length) % TABS.length,
      Home: 0,
      End: TABS.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(TABS[next].key);
    document.getElementById(`admin-tab-${TABS[next].key}`)?.focus();
  }

  return (
    <div className="admin-page">
      <div className="page-header-row">
        <h1>Administração</h1>
      </div>
      <div className="tab-folder admin-tablist" role="tablist" aria-label="Seções da administração" onKeyDown={handleKeyDown}>
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            id={`admin-tab-${key}`}
            type="button"
            role="tab"
            aria-selected={tab === key}
            aria-controls={`admin-panel-${key}`}
            tabIndex={tab === key ? 0 : -1}
            className={`tab-folder-btn${tab === key ? ' active' : ''}`}
            onClick={() => select(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {TABS.map(({ key, Panel }) => (
        <div
          key={key}
          id={`admin-panel-${key}`}
          role="tabpanel"
          aria-labelledby={`admin-tab-${key}`}
          className="tab-folder-panel"
          hidden={tab !== key}
        >
          {visited.includes(key) && <Panel adminId={adminId} active={tab === key} />}
        </div>
      ))}
    </div>
  );
}
