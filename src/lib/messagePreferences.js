import { useSyncExternalStore } from 'react';
import { upsertUiPreferences } from '@/lib/uiPreferences';
import {
  addTemplate as addTemplateTo,
  dismissAwaiting as dismissIn,
  removeTemplate as removeTemplateFrom,
  setGroupOrder,
  sanitizeMessagePreferences,
} from './messagePreferencesMap';

// Preferências de Mensagens da conta (dispensas do "Aguardando sua resposta" e
// modelos de resposta) — specs/capabilities/messages-inbox-tools.md. Mesmo
// padrão de missedAssignments.js: localStorage + write-through em ui_preferences.

export const MESSAGE_PREFERENCES_KEY = 'vertice:message-preferences';
const CHANGE_EVENT = 'vertice:message-preferences-change';
const EMPTY = Object.freeze({
  dismissedAwaiting: Object.freeze({}),
  templates: Object.freeze([]),
  groupOrder: Object.freeze([]),
});

let userChanged = false;
let syncTimer = null;
let cachedRaw;
let cachedPrefs = EMPTY;

export function hasUserChangedMessagePreferences() {
  return userChanged;
}

export function getStoredMessagePreferences() {
  if (typeof window === 'undefined') return EMPTY;
  let raw = null;
  try {
    raw = window.localStorage.getItem(MESSAGE_PREFERENCES_KEY);
  } catch {
    return EMPTY;
  }
  if (raw === cachedRaw) return cachedPrefs;
  cachedRaw = raw;
  try {
    cachedPrefs = raw ? sanitizeMessagePreferences(JSON.parse(raw)) : EMPTY;
  } catch {
    cachedPrefs = EMPTY;
  }
  return cachedPrefs;
}

export function setStoredMessagePreferences(prefs, { syncRemote = false } = {}) {
  if (typeof window === 'undefined') return;
  const clean = sanitizeMessagePreferences(prefs);
  try {
    window.localStorage.setItem(MESSAGE_PREFERENCES_KEY, JSON.stringify(clean));
  } catch {
    // best-effort
  }
  if (syncRemote) {
    userChanged = true;
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncTimer = null;
      upsertUiPreferences({ message_preferences: clean }).catch(() => {});
    }, 450);
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function dismissAwaitingReply(conversationId, lastMessageAt) {
  setStoredMessagePreferences(dismissIn(getStoredMessagePreferences(), conversationId, lastMessageAt), {
    syncRemote: true,
  });
}

export function saveMessageTemplate(name, body) {
  const id = `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  setStoredMessagePreferences(addTemplateTo(getStoredMessagePreferences(), { id, name, body }), { syncRemote: true });
}

// Ordem dos grupos (cursos e "Mensagens diretas") arrastada em /mensagens.
export function saveMessageGroupOrder(order) {
  setStoredMessagePreferences(setGroupOrder(getStoredMessagePreferences(), order), { syncRemote: true });
}

export function deleteMessageTemplate(id) {
  setStoredMessagePreferences(removeTemplateFrom(getStoredMessagePreferences(), id), { syncRemote: true });
}

function subscribe(callback) {
  const onStorage = (e) => {
    if (e.key === null || e.key === MESSAGE_PREFERENCES_KEY) callback();
  };
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener('storage', onStorage);
  };
}

export function useMessagePreferences() {
  return useSyncExternalStore(subscribe, getStoredMessagePreferences, () => EMPTY);
}
