import Link from 'next/link';
import { isDeliverableEmail } from '@/lib/admin/rules';
import Sidebar from '@/components/Sidebar';
import Topbar from '@/components/Topbar';
import { MobileNavProvider } from '@/components/MobileNavProvider';
import { WorkspaceScopeProvider } from '@/components/WorkspaceScopeProvider';
import { ViewRoleProvider } from '@/components/ViewRoleProvider';
import CanvasConnectionPopup from '@/components/CanvasConnectionPopup';
import ServiceWorkerRegistration from '@/components/ServiceWorkerRegistration';
import UiPreferencesSync from '@/components/UiPreferencesSync';
import MessageWindowSync from '@/components/MessageWindowSync';
import QueryProvider from '@/components/QueryProvider';
import { getSupabaseUser } from '@/lib/supabaseServerClient';
import { getCanvasIntegrationMetaCached } from '@/lib/canvasIntegration';
import { rolesAreStale } from '@/lib/courseRoles';
import { isRolesFeatureEnabled } from '@/lib/roles/permissions';
import { getAdminContext } from '@/lib/admin/guard';

export default async function DashboardLayout({ children }) {
  // Memoizado por requisição (mesma chamada do Topbar). O id escopa o cache
  // local de consultas — ver QueryProvider.jsx / ADR-0015.
  const { user } = await getSupabaseUser();
  const { isAdmin } = await getAdminContext();

  let initialStatus = null;
  if (user) {
    try {
      const canvas = await getCanvasIntegrationMetaCached(user.id);
      if (!canvas) {
        initialStatus = {
          connected: false,
          roles: [],
          primaryRole: null,
          granularRoles: [],
          rolesByCourse: {},
          rolesStale: false,
        };
      } else {
        const metadata = canvas.metadata ?? {};
        const hasLegacyRoles = Array.isArray(metadata.roles) && metadata.roles.length > 0;
        const hasGranularRoles = Array.isArray(metadata.granular_roles) && metadata.granular_roles.length > 0;
        const rolesReady = isRolesFeatureEnabled() ? hasGranularRoles : hasLegacyRoles;
        // Só injeta initialStatus quando os papéis já estão populados no banco;
        // contas antigas aguardam /api/canvas/status sem piscar papel `observer`.
        if (rolesReady) {
          initialStatus = {
            connected: true,
            tokenInvalid: false,
            baseUrl: canvas.baseUrl,
            displayName: canvas.displayName ?? null,
            avatarUrl: canvas.avatarUrl ?? null,
            providerUserId: canvas.providerUserId ?? null,
            roles: Array.isArray(metadata.roles) ? metadata.roles : [],
            primaryRole: metadata.primary_role ?? null,
            granularRoles: Array.isArray(metadata.granular_roles) ? metadata.granular_roles : [],
            rolesByCourse:
              metadata.roles_by_course && typeof metadata.roles_by_course === 'object' ? metadata.roles_by_course : {},
            rolesStale: rolesAreStale(metadata),
          };
        }
      }
    } catch {
      // fallback silencioso para busca no cliente via /api/canvas/status
    }
  }

  return (
    // Mounted here (not inside a single page, unlike TasksProvider) so the
    // active-workspace scope and its Topbar switcher are available across
    // every dashboard route without remounting on client-side navigation.
    <QueryProvider userId={user?.id ?? null}>
      <ViewRoleProvider initialStatus={initialStatus}>
        <WorkspaceScopeProvider>
          <MobileNavProvider>
            <ServiceWorkerRegistration />
            <UiPreferencesSync />
            <MessageWindowSync />
            <CanvasConnectionPopup />
            <div className="dashboard-shell">
              <Sidebar isAdmin={isAdmin} />
              <div className="dashboard-main">
                <Topbar />
                <div className="dashboard-content">
                  {user && !isDeliverableEmail(user.email) && (
                    <p className="alert alert-warning" role="status">
                      Sua conta não tem um e-mail válido. <Link href="/perfil?tab=geral">Informar meu e-mail</Link>
                    </p>
                  )}
                  {children}
                </div>
              </div>
            </div>
          </MobileNavProvider>
        </WorkspaceScopeProvider>
      </ViewRoleProvider>
    </QueryProvider>
  );
}
