import QueryProvider from '@/components/QueryProvider';
import { ViewRoleProvider } from '@/components/ViewRoleProvider';

// Janela de uma conversa (ADR-0033): fora do grupo (dashboard), sem sidebar nem
// topbar. `userId={null}` deixa o cache só em memória, para esta janela não
// sobrescrever no IndexedDB o cache da janela principal.
export default function MessageWindowLayout({ children }) {
  return (
    <QueryProvider userId={null}>
      <ViewRoleProvider>{children}</ViewRoleProvider>
    </QueryProvider>
  );
}
