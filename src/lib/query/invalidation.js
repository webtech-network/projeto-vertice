import { getQueryClient } from './queryClient';
import { canvasKeys } from './canvasQueries';
import { setFavoriteCourse } from './messageListOps';

// Invalidações após mutações no Canvas (ADR-0015). Invalidar só marca como
// vencido: consultas na tela revalidam já; as demais, quando forem lidas de
// novo. Nunca lançam — falhar aqui não pode quebrar o fluxo que já deu certo.

function invalidate(filters) {
  getQueryClient()
    .invalidateQueries(Array.isArray(filters) ? { queryKey: filters } : filters)
    .catch(() => {});
}

// ['canvas', 'courses', <id>, 'messages'] de qualquer curso.
const anyCourseMessages = {
  predicate: (query) =>
    query.queryKey[0] === 'canvas' && query.queryKey[1] === 'courses' && query.queryKey[3] === 'messages',
};

// Nota enviada: muda needs_grading_count da atividade, do curso e do painel.
export function invalidateAfterGrading(courseId) {
  invalidate(canvasKeys.assignments(courseId));
  invalidate(canvasKeys.courses);
  invalidate(canvasKeys.dashboardSummaryAll);
}

// Mensagem enviada/respondida/arquivada: caixa de entrada, mensagens do curso
// (de todos, quando o curso não é conhecido — ex.: resposta na caixa geral) e
// contadores (lista de cursos e painel).
export function invalidateAfterMessaging(courseId) {
  invalidate(canvasKeys.messagesInbox);
  invalidate(canvasKeys.messagesUnreadCount);
  invalidate(['canvas', 'messages', 'archived']);
  invalidate(courseId ? canvasKeys.courseMessages(courseId) : anyCourseMessages);
  invalidate(canvasKeys.courses);
  invalidate(canvasKeys.dashboardSummaryAll);
}

// Lida/não lida mudou (marcar ou abrir a conversa): só o contador da Sidebar;
// as listas já foram corrigidas no cache (messageCache.js).
export function invalidateUnreadCount() {
  invalidate(canvasKeys.messagesUnreadCount);
}

// Curso favoritado/desfavoritado: a caixa de Mensagens agrupa pelos cursos
// favoritos (vêm no mesmo payload da caixa). Ajusta a lista em cache já (o
// grupo aparece/some na hora) e marca para buscar de novo ao abrir. O painel
// também conta só favoritos.
export function invalidateAfterFavoriteChange(course, isFavorite) {
  getQueryClient().setQueryData(canvasKeys.messagesInbox, (prev) =>
    setFavoriteCourse(prev, { ...course, is_favorite: isFavorite }, isFavorite),
  );
  invalidate(canvasKeys.messagesInbox);
  invalidate(canvasKeys.dashboardSummaryAll);
}
