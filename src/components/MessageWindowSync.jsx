'use client';

import { useEffect } from 'react';
import { subscribeMessaging } from '@/lib/messageWindow';
import { invalidateAfterMessaging, invalidateUnreadCount } from '@/lib/query/invalidation';
import { clearDraft } from '@/lib/messageLocalStores';
import {
  patchConversationInCaches,
  removeConversationFromActiveCaches,
  removeConversationFromArchivedCaches,
} from '@/lib/query/messageCache';

// Aplica no cache desta janela o que foi feito numa janela de conversa.
export default function MessageWindowSync() {
  useEffect(
    () =>
      subscribeMessaging(({ type, conversationId, courseId, starred }) => {
        if (type === 'read') {
          patchConversationInCaches(conversationId, { workflow_state: 'read' });
          invalidateUnreadCount();
        }
        // Resposta enviada na janela: o rascunho salvo do popup acabou, mesmo
        // que nenhuma lista de mensagens esteja aberta nesta janela.
        if (type === 'replied') clearDraft(`reply:${conversationId}`);
        if (type === 'starred') patchConversationInCaches(conversationId, { starred });
        if (type === 'archived') removeConversationFromActiveCaches(conversationId);
        if (type === 'unarchived') removeConversationFromArchivedCaches(conversationId);
        if (type === 'replied' || type === 'archived' || type === 'unarchived') invalidateAfterMessaging(courseId);
      }),
    [],
  );
  return null;
}
