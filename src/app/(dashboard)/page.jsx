import { getSupabaseUser } from '@/lib/supabaseServerClient';
import { getDisplayName } from '@/lib/supabaseUserDisplay';
import DashboardPanel from '@/components/DashboardPanel';
import WebTechFooter from '@/components/WebTechFooter';

export default async function HomePage() {
  const { user } = await getSupabaseUser();
  if (!user) {
    return null; // proxy already redirects unauthenticated requests to /login
  }

  return (
    <main className="bento-dashboard">
      <DashboardPanel
        name={getDisplayName(user)?.trim().split(/\s+/)[0] || 'estudante'}
        today={new Date().toISOString()}
      />

      {/* "Sobre o Vértice" moved to its own dedicated page (/sobre,
          reachable from the sidebar's "Mais opções" menu) — this footer is
          the same horizontal bar layout as /login's (WebTechFooter.jsx's
          "bar" variant) minus the legal links, which only make sense on the
          entry screen. */}
      <WebTechFooter variant="bar" showLinks={false} compact />
    </main>
  );
}
