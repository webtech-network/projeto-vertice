'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { BENTO_SIZES, widgetSizes } from '@/lib/dashboardWidgetLayout';
import Modal from './Modal';

const exampleTitles = {
  first: ['Revisar o projeto', 'Ler material da aula'],
  second: ['Prova de algoritmos', 'Apresentação do projeto'],
  notices: ['Prazo de entrega', 'Plantão de dúvidas'],
  wide: ['Projeto de interface', 'Banco de Dados'],
  doingTasks: ['Revisar referências', 'Organizar a entrega'],
  shortcuts: ['Materiais da turma', 'Portal acadêmico'],
  pendingList: ['Revisar atividade', 'Conferir entrega'],
  recent: ['Exercício em grupo', 'Seminário'],
};

function WidgetPreview({ id, label, size, role }) {
  const exampleValue = id === 'notices' ? '06' : id === 'second' ? '02' : '03';
  const isCounter = !exampleTitles[id] && id !== 'calendar';
  return (
    <div className="bento-catalog-preview" data-size={size} aria-hidden="true">
      <div className="bento-preview-sheet">
        <strong>{label}</strong>
        {size === 'half' || isCounter ? (
          <span className="bento-preview-count">{exampleValue}</span>
        ) : id === 'calendar' ? (
          <div className="bento-preview-calendar">
            {Array.from({ length: 21 }, (_, index) => (
              <span key={index} data-event={[3, 10, 18].includes(index) || undefined}>
                {index + 1}
              </span>
            ))}
          </div>
        ) : (
          <ul className="bento-preview-rows">
            {(id === 'wide' && role === 'teacher'
              ? ['WebTech', 'Algoritmos']
              : exampleTitles[id]
            ).map((item, index) => (
              <li key={item}>
                <span>{item}</span>
                {id === 'wide' && role === 'student' && <small>{index ? '8,8' : '9,5'}</small>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function DashboardWidgetCatalog({
  widgets,
  role,
  isEnabled,
  getSize,
  onConfigure,
  onRemove,
  onEditLayout,
  onClose,
}) {
  const [selected, setSelected] = useState(null);
  const [size, setSize] = useState(null);
  const backButton = useRef(null);

  useEffect(() => {
    if (selected) {
      backButton.current?.closest('[role="dialog"]')?.scrollTo({ top: 0 });
      backButton.current?.focus({ preventScroll: true });
    }
  }, [selected]);

  function openWidget(id) {
    setSelected(id);
    setSize(getSize(id));
  }

  return (
    <Modal title={selected ? widgets[selected] : 'Personalizar widgets'} onClose={onClose}>
      {selected ? (
        <>
          <button
            ref={backButton}
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setSelected(null)}
          >
            <ArrowLeft size={15} aria-hidden="true" /> Todos os widgets
          </button>
          <fieldset className="bento-catalog-sizes">
            <legend>Qual tamanho você quer?</legend>
            <div className="bento-catalog-grid">
              {widgetSizes(selected, role).map((option) => (
                <label key={option} className="bento-catalog-option">
                  <WidgetPreview
                    id={selected}
                    label={widgets[selected]}
                    size={option}
                    role={role}
                  />
                  <span>
                    <input
                      type="radio"
                      name="dashboard-widget-size"
                      value={option}
                      checked={size === option}
                      onChange={() => setSize(option)}
                    />
                    {BENTO_SIZES[option].label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="bento-widget-modal-actions">
            {isEnabled(selected) && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  onRemove(selected);
                  setSelected(null);
                }}
              >
                Remover do painel
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onConfigure(selected, size);
                setSelected(null);
              }}
            >
              {isEnabled(selected) ? 'Aplicar tamanho' : 'Adicionar ao painel'}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="bento-catalog-grid">
            {Object.entries(widgets).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className="bento-catalog-option"
                onClick={() => openWidget(id)}
              >
                <WidgetPreview id={id} label={label} size={getSize(id)} role={role} />
                <span>{label}</span>
                {isEnabled(id) && (
                  <small>
                    <Check size={12} aria-hidden="true" /> No painel
                  </small>
                )}
              </button>
            ))}
          </div>
          <div className="bento-widget-modal-actions">
            <button type="button" className="btn btn-primary" onClick={onEditLayout}>
              Organizar grade
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
