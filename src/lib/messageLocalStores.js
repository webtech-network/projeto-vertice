import { useSyncExternalStore } from 'react';
import { TRIAGE_CATEGORIES } from './messageInsights.js';

// Dados de Mensagens que ficam só neste navegador (apagados no logout, ver
// userLocalPreferences.js): triagem por IA e rascunhos. specs/capabilities/messages-ai-assist.md.

export const MESSAGE_TRIAGE_KEY = 'vertice:message-triage';
export const MESSAGE_DRAFTS_KEY = 'vertice:message-drafts';
const MAX_TRIAGE = 1000;
const MAX_DRAFTS = 50;

function createStore(key, sanitize) {
  const event = `${key}-change`;
  const empty = Object.freeze({});
  let cachedRaw;
  let cached = empty;

  function get() {
    if (typeof window === 'undefined') return empty;
    let raw = null;
    try {
      raw = window.localStorage.getItem(key);
    } catch {
      return empty;
    }
    if (raw === cachedRaw) return cached;
    cachedRaw = raw;
    try {
      cached = raw ? sanitize(JSON.parse(raw)) : empty;
    } catch {
      cached = empty;
    }
    return cached;
  }

  function set(value) {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(key, JSON.stringify(sanitize(value)));
    } catch {
      // best-effort (cota cheia, modo privado)
    }
    window.dispatchEvent(new Event(event));
  }

  function subscribe(callback) {
    const onStorage = (e) => {
      if (e.key === null || e.key === key) callback();
    };
    window.addEventListener(event, callback);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(event, callback);
      window.removeEventListener('storage', onStorage);
    };
  }

  return { get, set, subscribe, empty };
}

export function sanitizeTriageMap(value) {
  const out = {};
  if (!value || typeof value !== 'object') return out;
  const entries = Object.entries(value)
    .filter(([id, entry]) => /^\d+$/.test(id) && entry && TRIAGE_CATEGORIES.includes(entry.category) && typeof entry.at === 'string')
    .map(([id, entry]) => [id, { category: entry.category, at: entry.at.slice(0, 64) }])
    .sort((a, b) => (b[1].at > a[1].at ? 1 : b[1].at < a[1].at ? -1 : 0))
    .slice(0, MAX_TRIAGE);
  for (const [id, entry] of entries) {
    out[id] = entry;
  }
  return out;
}

export function sanitizeDraftMap(value) {
  const out = {};
  if (!value || typeof value !== 'object') return out;
  const entries = Object.entries(value)
    .filter(([key, d]) => typeof key === 'string' && d && typeof d === 'object')
    .map(([key, d]) => [
      key.slice(0, 120),
      {
        subject: typeof d.subject === 'string' ? d.subject.slice(0, 500) : '',
        body: typeof d.body === 'string' ? d.body.slice(0, 20000) : '',
        savedAt: Number.isFinite(d.savedAt) ? d.savedAt : 0,
      },
    ])
    .filter(([, d]) => d.subject.trim() || d.body.trim())
    .sort((a, b) => b[1].savedAt - a[1].savedAt)
    .slice(0, MAX_DRAFTS);
  for (const [key, d] of entries) out[key] = d;
  return out;
}

const triageStore = createStore(MESSAGE_TRIAGE_KEY, sanitizeTriageMap);
const draftStore = createStore(MESSAGE_DRAFTS_KEY, sanitizeDraftMap);

export function useTriageMap() {
  return useSyncExternalStore(triageStore.subscribe, triageStore.get, () => triageStore.empty);
}

// `results`: { id: categoria }; `atById`: { id: last_message_at }.
export function saveTriageResults(results, atById) {
  const next = { ...triageStore.get() };
  for (const [id, category] of Object.entries(results)) {
    next[id] = { category, at: atById[id] ?? '' };
  }
  triageStore.set(next);
}

export function getDraft(key) {
  return key ? (draftStore.get()[key] ?? null) : null;
}

export function saveDraft(key, { subject = '', body = '' }) {
  if (!key) return;
  const next = { ...draftStore.get() };
  if (!subject.trim() && !body.trim()) delete next[key];
  else next[key] = { subject, body, savedAt: Date.now() };
  draftStore.set(next);
}

export function clearDraft(key) {
  if (!key) return;
  const next = { ...draftStore.get() };
  if (!(key in next)) return;
  delete next[key];
  draftStore.set(next);
}
