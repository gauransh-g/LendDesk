import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { loansApi } from '../api/loans.js';
import { statsApi } from '../api/stats.js';
import { useAuth } from '../hooks/useAuth.js';
import styles from './DashboardPage.module.css';

export function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [status, setStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [returningId, setReturningId] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let ignore = false;

    async function fetchStats() {
      try {
        const data = await statsApi.get();
        if (!ignore) {
          setStats(data);
          setLoadError('');
          setStatus('ready');
        }
      } catch (err) {
        if (!ignore) {
          setLoadError(err.message || 'Unable to load dashboard stats');
          setStatus('error');
        }
      }
    }

    fetchStats();
    return () => {
      ignore = true;
    };
  }, [reloadTick]);

  function refreshStats() {
    setStatus('loading');
    setLoadError('');
    setReloadTick((prev) => prev + 1);
  }

  async function handleQuickReturn(loanId) {
    setActionError('');
    setReturningId(loanId);
    try {
      await loansApi.returnLoan(loanId);
      setReloadTick((prev) => prev + 1);
    } catch (err) {
      setActionError(err.message || 'Unable to mark loan as returned');
    } finally {
      setReturningId(null);
    }
  }

  return (
    <section className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Dashboard</h1>
          <p className={styles.subtitle}>
            Welcome back, {user?.name}. Here is a live summary of your desk.
          </p>
        </div>

        <div className={styles.headerActions}>
          <Link to="/items" className={styles.secondaryLink}>
            Manage Items
          </Link>
          <Link to="/loans" className={styles.primaryLink}>
            Lend Equipment
          </Link>
        </div>
      </div>

      {actionError && (
        <div className={styles.alert} role="alert">
          <span>{actionError}</span>
          <button type="button" className={styles.retryBtn} onClick={() => setActionError('')}>
            Dismiss
          </button>
        </div>
      )}

      {status === 'loading' && (
        <div className={styles.stateBox} role="status">
          Loading dashboard summary...
        </div>
      )}

      {status === 'error' && (
        <div className={styles.alert} role="alert">
          <span>{loadError}</span>
          <button type="button" className={styles.retryBtn} onClick={refreshStats}>
            Retry
          </button>
        </div>
      )}

      {status === 'ready' && stats && (
        <>
          <div className={styles.statsGrid}>
            <article className={styles.statCard}>
              <p className={styles.statLabel}>Equipment Items</p>
              <p className={styles.statValue}>{stats.totalItems}</p>
              <p className={styles.statHint}>
                {stats.availableUnits} of {stats.totalUnits} units available
              </p>
            </article>

            <article className={styles.statCard}>
              <p className={styles.statLabel}>Units on Loan</p>
              <p className={styles.statValue}>{stats.unitsOnLoan}</p>
              <p className={styles.statHint}>
                Across {stats.activeLoansCount} open loan
                {stats.activeLoansCount === 1 ? '' : 's'}
              </p>
            </article>

            <article
              className={`${styles.statCard} ${
                stats.overdueLoansCount > 0 ? styles.statCardAlert : ''
              }`}
            >
              <p className={styles.statLabel}>Overdue Loans (UTC)</p>
              <p
                className={`${styles.statValue} ${
                  stats.overdueLoansCount > 0 ? styles.statValueAlert : ''
                }`}
              >
                {stats.overdueLoansCount}
              </p>
              <p className={styles.statHint}>
                {stats.overdueLoansCount > 0 ? (
                  <Link to="/loans?status=overdue">Review overdue loans</Link>
                ) : (
                  'All due dates are on track'
                )}
              </p>
            </article>
          </div>

          {stats.totalItems === 0 ? (
            <div className={styles.stateBox}>
              Your inventory is empty right now. Add equipment items to start tracking stock and
              loans.
              <div className={styles.emptyActions}>
                <Link to="/items" className={styles.primaryLink}>
                  Add your first item
                </Link>
              </div>
            </div>
          ) : (
            <>
              {stats.overdueLoans.length > 0 && (
                <section className={styles.card} aria-labelledby="overdue-heading">
                  <div className={styles.sectionHeader}>
                    <h2 id="overdue-heading" className={styles.sectionTitle}>
                      Overdue Loans
                    </h2>
                    <Link to="/loans?status=overdue">View all overdue</Link>
                  </div>

                  <div className={styles.loanList}>
                    {stats.overdueLoans.map((loan) => (
                      <article
                        key={loan.id}
                        className={`${styles.loanItem} ${styles.loanItemOverdue}`}
                      >
                        <div>
                          <p className={styles.loanName}>
                            {loan.itemName} &times; {loan.quantity}
                          </p>
                          <div className={styles.loanMeta}>
                            <span className={styles.badgeOverdue}>Overdue</span>
                            <span>Borrower: {loan.borrowerName}</span>
                            <span>Due: {loan.dueDate}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          className={styles.returnBtn}
                          onClick={() => handleQuickReturn(loan.id)}
                          disabled={returningId === loan.id}
                        >
                          {returningId === loan.id ? 'Returning...' : 'Mark Returned'}
                        </button>
                      </article>
                    ))}
                  </div>
                </section>
              )}

              <section className={styles.card} aria-labelledby="recent-loans-heading">
                <div className={styles.sectionHeader}>
                  <h2 id="recent-loans-heading" className={styles.sectionTitle}>
                    Open Loans
                  </h2>
                  <Link to="/loans?status=active">View all loans</Link>
                </div>

                {stats.recentActiveLoans.length === 0 ? (
                  <p className={styles.statHint}>No equipment is currently checked out.</p>
                ) : (
                  <div className={styles.loanList}>
                    {stats.recentActiveLoans.map((loan) => (
                      <article key={loan.id} className={styles.loanItem}>
                        <div>
                          <p className={styles.loanName}>
                            {loan.itemName} &times; {loan.quantity}
                          </p>
                          <div className={styles.loanMeta}>
                            <span
                              className={loan.isOverdue ? styles.badgeOverdue : styles.badgeActive}
                            >
                              {loan.isOverdue ? 'Overdue' : 'Active'}
                            </span>
                            <span>Borrower: {loan.borrowerName}</span>
                            <span>Due: {loan.dueDate}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          className={styles.returnBtn}
                          onClick={() => handleQuickReturn(loan.id)}
                          disabled={returningId === loan.id}
                        >
                          {returningId === loan.id ? 'Returning...' : 'Mark Returned'}
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </>
      )}
    </section>
  );
}
