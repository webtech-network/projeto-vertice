'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { ClipboardList } from 'lucide-react';
import { useCourseAssignmentsQuery } from '@/lib/query/canvasQueries';
import { findMentionedAssignments } from '@/lib/messageInsights';

function formatDue(iso) {
  if (!iso) return 'sem prazo';
  try {
    return `prazo ${new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`;
  } catch {
    return 'sem prazo';
  }
}

// Atividades do curso citadas na conversa aberta (specs/capabilities/messages-ai-assist.md).
// Usa o mesmo cache da aba Atividades; falha ao buscar = nenhum selo.
export default function MessageAssignmentChips({ courseId, text }) {
  const query = useCourseAssignmentsQuery(courseId, { enabled: Boolean(courseId) });
  const mentioned = useMemo(() => findMentionedAssignments(text, query.data ?? []), [text, query.data]);
  if (!courseId || mentioned.length === 0) return null;
  return (
    <ul className="message-assignment-chips" aria-label="Atividades citadas na conversa">
      {mentioned.map((a) => (
        <li key={a.id}>
          <Link href={`/courses/${courseId}?tab=atividades`} className="message-assignment-chip">
            <ClipboardList size={13} strokeWidth={1.9} aria-hidden="true" />
            <span className="message-assignment-name">{a.name}</span>
            <span className="message-assignment-due">{formatDue(a.due_at)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
