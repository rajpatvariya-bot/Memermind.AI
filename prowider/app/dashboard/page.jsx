import Dashboard from '@/components/Dashboard';
import { dashboardData } from '@/lib/distribution.mjs';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Dashboard' };
export default async function DashboardPage() {
  let initial = null;
  try { initial = JSON.parse(JSON.stringify(await dashboardData(new URLSearchParams()))); }
  catch (error) { console.error('Dashboard unavailable', error.message); }
  return <Dashboard initial={initial}/>;
}
