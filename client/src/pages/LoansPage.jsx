import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { itemsApi } from '../api/items.js';
import { loansApi } from '../api/loans.js';
import styles from './LoansPage.module.css';

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'returned', label: 'Returned' },
];

const VALID_STATUSES = new Set(['active', 'overdue', 'returned']);

function getTodayUtcDate() {
  return new Date().toISOString().slice(0, 10);
}

export function LoansPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawStatus = searchParams.get('status') || '';
  const statusFilter = VALID_STATUSES.has(rawStatus) ? rawStatus : '';

  const [loans, setLoans] = useState([]);
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);

  const [loadStatus, setLoadStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');

  // Create loan form state
  const [itemId, setItemId] = useState('');
  const [borrowerName, setBorrowerName] = useState('');
  const [borrowerContact, setBorrowerContact] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [dueDate, setDueDate] = useState(getTodayUtcDate);
  const [formErrors, setFormErrors] = useState({});
  const [formMessage, setFormMessage] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const [returningId, setReturningId] = useState(null);

  useEffect(() => {
    let ignore = false;

    async function fetchLoansAndItems() {
      try {
        const [loansData, itemsData] = await Promise.all([
          loansApi.list({ status: statusFilter, page, limit: 10 }),
          itemsApi.list({ limit: 100 }),
        ]);
        if (!ignore) {
          setLoans(loansData.loans);
          setPagination(loansData.pagination);
          setItems(itemsData.items);
          setLoadError('');
          setLoadStatus('ready');
        }
      } catch (err) {
        if (!ignore) {
          setLoadError(err.message || 'Unable to load loans');
          setLoadStatus('error');
        }
      }
    }

    fetchLoansAndItems();
    return () => {
      ignore = true;
    };
  }, [statusFilter, page, reloadTick]);

  function refreshAll() {
    setLoadStatus('loading');
    setLoadError('');
    setReloadTick((prev) => prev + 1);
  }

  async function handleCreateLoan(event) {
    event.preventDefault();
    setFormErrors({});
    setFormMessage('');
    setActionError('');
    setIsCreating(true);

    try {
      await loansApi.create({
        itemId,
        borrowerName,
        borrowerContact,
        quantity,
        dueDate,
      });
      setBorrowerName('');
      setBorrowerContact('');
      setQuantity('1');
      setDueDate(getTodayUtcDate());
      setPage(1);
      setReloadTick((prev) => prev + 1);
    } catch (err) {
      if (err.details && typeof err.details === 'object' && !Array.isArray(err.details)) {
        setFormErrors(err.details);
      } else {
        setFormMessage(err.message || 'Unable to record loan');
      }
    } finally {
      setIsCreating(false);
    }
  }

  async function handleReturnLoan(loanId) {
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

  function handleFilterChange(nextStatus) {
    if (nextStatus) {
      setSearchParams({ status: nextStatus });
    } else {
      setSearchParams({});
    }
    setPage(1);
  }

  function statusBadgeClass(loanStatus) {
    if (loanStatus === 'overdue') return `${styles.badge} ${styles.badgeOverdue}`;
    if (loanStatus === 'returned') return `${styles.badge} ${styles.badgeReturned}`;
    return `${styles.badge} ${styles.badgeActive}`;
  }

  return (
    <section className={styles.page}>
      <div>
        <h1 className={styles.title}>Loans</h1>
        <p className={styles.subtitle}>
          Lend equipment to borrowers, track due dates, and restore stock upon return.
        </p>
      </div>

      <section className={styles.card} aria-labelledby="new-loan-heading">
        <h2 id="new-loan-heading" className={styles.cardTitle}>
          Lend Equipment
        </h2>

        {formMessage && (
          <div className={styles.alert} role="alert" style={{ marginBottom: '0.85rem' }}>
            {formMessage}
          </div>
        )}

        <form className={styles.formGrid} onSubmit={handleCreateLoan} noValidate>
          <div className={styles.field}>
            <label htmlFor="loan-item" className={styles.label}>
              Equipment Item
            </label>
            <select
              id="loan-item"
              className={`${styles.select} ${formErrors.itemId ? styles.inputError : ''}`}
              value={itemId}
              onChange={(e) => setItemId(e.target.value)}
              aria-invalid={Boolean(formErrors.itemId)}
              aria-describedby={formErrors.itemId ? 'loan-item-err' : undefined}
            >
              <option value="">Select an item...</option>
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.availableQty} / {item.totalQty} available)
                </option>
              ))}
            </select>
            {formErrors.itemId && (
              <p id="loan-item-err" className={styles.fieldError}>
                {formErrors.itemId}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="loan-quantity" className={styles.label}>
              Quantity
            </label>
            <input
              id="loan-quantity"
              type="number"
              min="1"
              step="1"
              className={`${styles.input} ${formErrors.quantity ? styles.inputError : ''}`}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              aria-invalid={Boolean(formErrors.quantity)}
              aria-describedby={formErrors.quantity ? 'loan-quantity-err' : undefined}
            />
            {formErrors.quantity && (
              <p id="loan-quantity-err" className={styles.fieldError}>
                {formErrors.quantity}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="loan-borrower" className={styles.label}>
              Borrower Name
            </label>
            <input
              id="loan-borrower"
              type="text"
              placeholder="e.g. Jordan Patel"
              className={`${styles.input} ${formErrors.borrowerName ? styles.inputError : ''}`}
              value={borrowerName}
              onChange={(e) => setBorrowerName(e.target.value)}
              aria-invalid={Boolean(formErrors.borrowerName)}
              aria-describedby={formErrors.borrowerName ? 'loan-borrower-err' : undefined}
            />
            {formErrors.borrowerName && (
              <p id="loan-borrower-err" className={styles.fieldError}>
                {formErrors.borrowerName}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="loan-contact" className={styles.label}>
              Borrower Contact (optional)
            </label>
            <input
              id="loan-contact"
              type="text"
              placeholder="Email, phone, or room #"
              className={`${styles.input} ${formErrors.borrowerContact ? styles.inputError : ''}`}
              value={borrowerContact}
              onChange={(e) => setBorrowerContact(e.target.value)}
              aria-invalid={Boolean(formErrors.borrowerContact)}
              aria-describedby={formErrors.borrowerContact ? 'loan-contact-err' : undefined}
            />
            {formErrors.borrowerContact && (
              <p id="loan-contact-err" className={styles.fieldError}>
                {formErrors.borrowerContact}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="loan-due" className={styles.label}>
              Due Date (UTC)
            </label>
            <input
              id="loan-due"
              type="date"
              className={`${styles.input} ${formErrors.dueDate ? styles.inputError : ''}`}
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              aria-invalid={Boolean(formErrors.dueDate)}
              aria-describedby={formErrors.dueDate ? 'loan-due-err' : undefined}
            />
            {formErrors.dueDate && (
              <p id="loan-due-err" className={styles.fieldError}>
                {formErrors.dueDate}
              </p>
            )}
          </div>

          <div className={styles.formActions}>
            <button type="submit" className={styles.primaryBtn} disabled={isCreating}>
              {isCreating ? 'Recording loan...' : 'Lend Item'}
            </button>
          </div>
        </form>
      </section>

      <div className={styles.tabs} role="group" aria-label="Filter loans by status">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value || 'all'}
            type="button"
            className={`${styles.tab} ${statusFilter === tab.value ? styles.tabActive : ''}`}
            onClick={() => handleFilterChange(tab.value)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {actionError && (
        <div className={styles.alert} role="alert">
          <span>{actionError}</span>
          <button type="button" className={styles.secondaryBtn} onClick={() => setActionError('')}>
            Dismiss
          </button>
        </div>
      )}

      {loadStatus === 'loading' && (
        <div className={styles.stateBox} role="status">
          Loading loans...
        </div>
      )}

      {loadStatus === 'error' && (
        <div className={styles.alert} role="alert">
          <span>{loadError}</span>
          <button type="button" className={styles.secondaryBtn} onClick={refreshAll}>
            Retry
          </button>
        </div>
      )}

      {loadStatus === 'ready' && loans.length === 0 && (
        <div className={styles.stateBox}>
          {statusFilter
            ? `No ${statusFilter} loans right now.`
            : 'No loans recorded yet. Lend an item above to start tracking.'}
        </div>
      )}

      {loadStatus === 'ready' && loans.length > 0 && (
        <>
          <div className={styles.list}>
            {loans.map((loan) => (
              <article
                key={loan.id}
                className={`${styles.loanCard} ${loan.isOverdue ? styles.loanOverdueCard : ''}`}
              >
                <div>
                  <h3 className={styles.loanTitle}>
                    {loan.itemName} &times; {loan.quantity}
                  </h3>
                  <div className={styles.loanMeta}>
                    <span className={statusBadgeClass(loan.status)}>
                      {loan.status.charAt(0).toUpperCase() + loan.status.slice(1)}
                    </span>
                    <span>Borrower: {loan.borrowerName}</span>
                    {loan.borrowerContact && <span>({loan.borrowerContact})</span>}
                    <span>Due: {loan.dueDate}</span>
                    {loan.returnedAt && (
                      <span>Returned: {new Date(loan.returnedAt).toISOString().slice(0, 10)}</span>
                    )}
                  </div>
                </div>

                {!loan.returnedAt && (
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    onClick={() => handleReturnLoan(loan.id)}
                    disabled={returningId === loan.id}
                  >
                    {returningId === loan.id ? 'Returning...' : 'Mark Returned'}
                  </button>
                )}
              </article>
            ))}
          </div>

          <div className={styles.pagination}>
            <span className={styles.pageInfo}>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} loan
              {pagination.total === 1 ? '' : 's'})
            </span>
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={pagination.page <= 1}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              >
                Previous
              </button>
              <button
                type="button"
                className={styles.secondaryBtn}
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((prev) => prev + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
