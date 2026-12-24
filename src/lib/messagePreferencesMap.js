// Formato de `ui_preferences.message_preferences` (puro, testável em node):
// { dismissedAwaiting: { "<conversationId>": "<last_message_at>" },
//   templates: [{ id, name, body }],
//   groupOrder: ["other" | "<courseId>", ...] }  (ordem dos grupos em /mensagens).

export const MAX_TEMPLATES = 30;
export const MAX_TEMPLATE_NAME = 60;
export const MAX_TEMPLATE_BODY = 4000;
export const MAX_DISMISSED = 500;
export const MAX_GROUP_ORDER = 200;

export function sanitizeMessagePreferences(value) {
  const src = value && typeof value === 'object' && !Array.isArray(value) ? value : {};

  const dismissedAwaiting = {};
  const rawDismissed = src.dismissedAwaiting && typeof src.dismissedAwaiting === 'object' ? src.dismissedAwaiting : {};
  const dismissedEntries = Object.entries(rawDismissed)
    .filter(([id, at]) => /^\d+$/.test(id) && typeof at === 'string')
    .map(([id, at]) => [id, at.slice(0, 64)])
    .sort((a, b) => (b[1] > a[1] ? 1 : b[1] < a[1] ? -1 : 0))
    .slice(0, MAX_DISMISSED);
  for (const [id, at] of dismissedEntries) {
    dismissedAwaiting[id] = at;
  }

  const templates = [];
  const seen = new Set();
  for (const t of Array.isArray(src.templates) ? src.templates : []) {
    if (!t || typeof t !== 'object') continue;
    const id = typeof t.id === 'string' && t.id ? t.id.slice(0, 40) : null;
    const name = typeof t.name === 'string' ? t.name.trim().slice(0, MAX_TEMPLATE_NAME) : '';
    const body = typeof t.body === 'string' ? t.body.slice(0, MAX_TEMPLATE_BODY) : '';
    if (!id || !name || !body.trim() || seen.has(id)) continue;
    seen.add(id);
    templates.push({ id, name, body });
    if (templates.length >= MAX_TEMPLATES) break;
  }

  const groupOrder = [];
  for (const key of Array.isArray(src.groupOrder) ? src.groupOrder : []) {
    const k = String(key);
    if ((k === 'other' || /^\d+$/.test(k)) && !groupOrder.includes(k)) groupOrder.push(k);
    if (groupOrder.length >= MAX_GROUP_ORDER) break;
  }

  return { dismissedAwaiting, templates, groupOrder };
}

export function setGroupOrder(prefs, order) {
  return sanitizeMessagePreferences({ ...sanitizeMessagePreferences(prefs), groupOrder: order });
}

export function dismissAwaiting(prefs, conversationId, lastMessageAt) {
  const clean = sanitizeMessagePreferences(prefs);
  return sanitizeMessagePreferences({
    ...clean,
    dismissedAwaiting: { ...clean.dismissedAwaiting, [String(conversationId)]: String(lastMessageAt ?? '') },
  });
}

export function addTemplate(prefs, { id, name, body }) {
  const clean = sanitizeMessagePreferences(prefs);
  if (clean.templates.length >= MAX_TEMPLATES) {
    throw new Error(`Limite de ${MAX_TEMPLATES} modelos atingido. Exclua um para salvar outro.`);
  }
  return sanitizeMessagePreferences({ ...clean, templates: [...clean.templates, { id, name, body }] });
}

export function removeTemplate(prefs, id) {
  const clean = sanitizeMessagePreferences(prefs);
  return { ...clean, templates: clean.templates.filter((t) => t.id !== id) };
}
