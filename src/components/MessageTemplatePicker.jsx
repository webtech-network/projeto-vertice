'use client';

import { useState } from 'react';
import { BookmarkPlus, Trash2 } from 'lucide-react';
import { applyTemplateVariables } from '@/lib/messageInsights';
import { deleteMessageTemplate, saveMessageTemplate, useMessagePreferences } from '@/lib/messagePreferences';
import { MAX_TEMPLATE_NAME } from '@/lib/messagePreferencesMap';

// Modelos de resposta salvos na conta (specs/capabilities/messages-ai-assist.md).
// Inserir troca as variáveis conhecidas (`vars`); `{aluno}` fica para o servidor
// trocar por destinatário quando não vier em `vars`.
export default function MessageTemplatePicker({ text, onChange, vars = {} }) {
  const { templates } = useMessagePreferences();
  const [managing, setManaging] = useState(false);
  const [error, setError] = useState(null);

  function insert(id) {
    const template = templates.find((t) => t.id === id);
    if (!template) return;
    const filled = applyTemplateVariables(template.body, vars);
    onChange(text.trim() ? `${text.replace(/\s+$/, '')}\n\n${filled}` : filled);
  }

  function saveCurrent() {
    setError(null);
    if (!text.trim()) return;
    const name = window.prompt('Nome do modelo:', '')?.trim();
    if (!name) return;
    try {
      saveMessageTemplate(name.slice(0, MAX_TEMPLATE_NAME), text);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="message-template-picker">
      <div className="compose-message-actions">
        <select
          aria-label="Inserir modelo de resposta"
          value=""
          onChange={(e) => insert(e.target.value)}
          disabled={templates.length === 0}
          title={templates.length === 0 ? 'Nenhum modelo salvo ainda' : undefined}
        >
          <option value="">{templates.length ? 'Inserir modelo…' : 'Sem modelos salvos'}</option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <button type="button" className="btn btn-secondary btn-sm" disabled={!text.trim()} onClick={saveCurrent}>
          <BookmarkPlus size={15} strokeWidth={1.8} aria-hidden="true" />
          Salvar como modelo
        </button>
        {templates.length > 0 && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            aria-expanded={managing}
            onClick={() => setManaging((v) => !v)}
          >
            {managing ? 'Fechar modelos' : 'Gerenciar modelos'}
          </button>
        )}
      </div>
      <p className="message-template-hint">
        Variáveis: <code>{'{aluno}'}</code> (primeiro nome), <code>{'{curso}'}</code>, <code>{'{atividade}'}</code>,{' '}
        <code>{'{prazo}'}</code>.
      </p>
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
      {managing && (
        <ul className="message-template-list">
          {templates.map((t) => (
            <li key={t.id}>
              <span className="message-template-name">{t.name}</span>
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                aria-label={`Excluir modelo ${t.name}`}
                title="Excluir modelo"
                onClick={() => {
                  if (window.confirm(`Excluir o modelo "${t.name}"?`)) deleteMessageTemplate(t.id);
                }}
              >
                <Trash2 size={14} strokeWidth={1.8} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
