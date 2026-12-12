import { Navigate, Outlet } from 'react-router';
import { useAuth } from '../hooks/useAuth.js';
import styles from './RouteGuard.module.css';

export function PublicOnlyRoute() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <main className={styles.center}>
        <div className={styles.box} role="status">
          Loading...
        </div>
      </main>
    );
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
