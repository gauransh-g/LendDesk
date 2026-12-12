import { Navigate, Outlet } from 'react-router';
import { useAuth } from '../hooks/useAuth.js';
import styles from './RouteGuard.module.css';

export function ProtectedRoute() {
  const { user, isLoading, authError, retrySession } = useAuth();

  if (isLoading) {
    return (
      <main className={styles.center}>
        <div className={styles.box} role="status">
          Checking session...
        </div>
      </main>
    );
  }

  if (authError) {
    return (
      <main className={styles.center}>
        <div className={`${styles.box} ${styles.errorBox}`} role="alert">
          <p className={styles.message}>{authError}</p>
          <button type="button" className={styles.retryBtn} onClick={retrySession}>
            Retry
          </button>
        </div>
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
