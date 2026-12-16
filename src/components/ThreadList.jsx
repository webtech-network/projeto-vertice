import { Paperclip } from 'lucide-react';
import { attachmentFlag, authorName, formatDate } from '@/lib/messageThread';

// Mensagens de uma conversa (já ordenadas).
export default function ThreadList({ messages, participants, currentUserId }) {
  return (
    <ul className="thread-list">
      {messages.map((message) => {
        const attachments = attachmentFlag(message);
        return (
          <li key={message.id} className="thread-message">
            <div className="thread-message-meta">
              <span className="thread-message-sender">{authorName(message, participants, currentUserId)}</span>
              <span className="thread-message-date">{formatDate(message.created_at)}</span>
            </div>
            <p className="thread-message-text">{message.body}</p>
            {attachments && (
              <span className="thread-attachment-flag">
                <Paperclip size={12} strokeWidth={2} />
                {attachments}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
