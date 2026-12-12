import { useAuth } from '../hooks/useAuth.js';

export function DashboardPage() {
  const { user } = useAuth();

  return (
    <section>
      <h1>Dashboard</h1>
      <p>Signed in as {user?.name}. Equipment inventory and loan summaries are next.</p>
    </section>
  );
}
