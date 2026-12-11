import { redirect } from 'next/navigation';
import AdminTabs from '@/components/admin/AdminTabs';
import { getAdminContext } from '@/lib/admin/guard';

export const metadata = { title: 'Administração' };

export default async function AdminPage() {
  const { user, isAdmin } = await getAdminContext();
  if (!isAdmin) redirect('/');
  return <AdminTabs adminId={user.id} />;
}
