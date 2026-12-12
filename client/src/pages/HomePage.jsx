import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import styles from './HomePage.module.css';

export function HomePage() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [status, setStatus] = useState('loading');
  const [health, setHealth] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let ignore = false;

    async function fetchHealth() {
      try {
        const data = await api.get('/api/health');
        if (!ignore) {
          setHealth(data);
          setStatus('ready');
        }
      } catch (err) {
        if (!ignore) {
          setErrorMessage(err.message || 'Unable to reach the server');
          setStatus('error');
        }
      }
    }

    fetchHealth();
    return () => {
      ignore = true;
    };
  }, [refreshKey]);

  function handleRetry() {
    setStatus('loading');
    setErrorMessage('');
    setRefreshKey((prev) => prev + 1);
  }

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <p className={styles.eyebrow}>Phase 1 Scaffold</p>
        <h1 className={styles.title}>LendDesk</h1>
        <p className={styles.subtitle}>
          Equipment lending tracker for clubs, labs, and small offices.
        </p>

        {status === 'loading' && (
          <div className={styles.statusBox} role="status">
            Checking API health...
          </div>
        )}

        {status === 'ready' && health && (
          <div className={`${styles.statusBox} ${styles.statusOk}`} role="status">
            <strong>API Status: {health.status}</strong>
            <p className={styles.meta}>Database: {health.database}</p>
          </div>
        )}

        {status === 'error' && (
          <div className={`${styles.statusBox} ${styles.statusError}`} role="alert">
            <strong>API Connection Failed</strong>
            <p className={styles.meta}>{errorMessage}</p>
            <button type="button" className={styles.retryBtn} onClick={handleRetry}>
              Retry
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
