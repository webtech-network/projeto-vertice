// Formatação de conversas do Canvas, compartilhada pela lista de mensagens
// (MessageList) e pela janela de uma conversa (MessageWindow).
import { courseMessagesUrl } from './canvasLinks.js';
import { conversationCourseId } from './messageInsights.js';

export function formatDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return '—';
  }
}

// The Conversation list endpoint doesn't reliably populate `start_at` in
// every Canvas instance — `last_message_at` (when the last message was
// actually sent) is the field that's consistently present, so it's tried
// first with `start_at` only as a fallback.
export function conversationDate(conversation) {
  return conversation.last_message_at || conversation.start_at || null;
}

// The list endpoint doesn't give a clean "author of the last message" field
// for group threads — `properties` includes 'last_author' when the CURRENT
// user wrote it (so "Você"); otherwise we fall back to the other
// participant(s), which is exact for the common 1:1 case and an honest
// approximation ("Fulano +N") for group conversations, without needing an
// extra per-conversation API call just to read message authorship.
export function senderName(conversation, currentUserId) {
  if (conversation.properties?.includes('last_author')) return 'Você';
  const participants = conversation.participants || [];
  const others = currentUserId ? participants.filter((p) => p.id !== currentUserId) : participants;
  const pool = others.length ? others : participants;
  if (pool.length === 0) return '—';
  if (pool.length === 1) return pool[0].name;
  return `${pool[0].name} +${pool.length - 1}`;
}

// Once the full thread is fetched, each individual message has a real
// author_id — no approximation needed like senderName() above.
export function authorName(message, participants, currentUserId) {
  if (message.author_id === currentUserId) return 'Você';
  return participants?.find((p) => p.id === message.author_id)?.name || 'Desconhecido';
}

// Only flags that attachments exist (icon + count), per request — never
// lists filenames or offers a download, this app has no file-serving story
// for Canvas attachments.
export function attachmentFlag(message) {
  const fileCount = message.attachments?.length || 0;
  const hasMedia = Boolean(message.media_comment);
  if (!fileCount && !hasMedia) return null;
  const parts = [];
  if (fileCount) parts.push(`${fileCount} anexo${fileCount > 1 ? 's' : ''}`);
  if (hasMedia) parts.push('mídia anexada');
  return parts.join(', ');
}

// Mensagens da thread, da mais recente para a mais antiga.
export function sortThread(messages) {
  return [...(messages || [])].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

// Canvas's Inbox is a single-page app with no confirmed, documented way to
// deep-link to one specific conversation (unlike courses/quizzes, which have
// stable REST-backed URLs) — a `conversationId` hash param was tried and
// didn't work against a real Canvas instance. The next best, verifiable
// thing: land on the Inbox already filtered to the message's course.
// `&course=course_<id>` (not the comma-joined `,course_<id>` form) is what
// actually scopes the view by course on a real Canvas instance — same
// format as canvasLinks.js's courseMessagesUrl, verified against
// pucminas.instructure.com. Só filtra quando o curso é certo
// (`conversationCourseId`: context_code ou um único curso em comum); com
// vários cursos em comum, abre a caixa de entrada geral.
export function conversationUrl(baseUrl, conversation) {
  const courseId = conversationCourseId(conversation);
  if (courseId) return courseMessagesUrl(baseUrl, courseId);
  return `${baseUrl}/conversations#filter=type=inbox`;
}
