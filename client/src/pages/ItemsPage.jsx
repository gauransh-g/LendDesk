import { useEffect, useState } from 'react';
import { itemsApi } from '../api/items.js';
import styles from './ItemsPage.module.css';

export function ItemsPage() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);

  const [status, setStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');

  // Create form state
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newTotalQty, setNewTotalQty] = useState('1');
  const [createErrors, setCreateErrors] = useState({});
  const [createMessage, setCreateMessage] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Edit & Delete state
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editTotalQty, setEditTotalQty] = useState('');
  const [editErrors, setEditErrors] = useState({});
  const [editMessage, setEditMessage] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim();
      if (trimmed !== searchQuery) {
        setSearchQuery(trimmed);
        setPage(1);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput, searchQuery]);

  useEffect(() => {
    let ignore = false;

    async function fetchItems() {
      try {
        const data = await itemsApi.list({
          search: searchQuery,
          category: categoryFilter,
          page,
          limit: 10,
        });
        if (!ignore) {
          setItems(data.items);
          setCategories(data.categories);
          setPagination(data.pagination);
          setLoadError('');
          setStatus('ready');
        }
      } catch (err) {
        if (!ignore) {
          setLoadError(err.message || 'Unable to load equipment items');
          setStatus('error');
        }
      }
    }

    fetchItems();
    return () => {
      ignore = true;
    };
  }, [searchQuery, categoryFilter, page, reloadTick]);

  function refreshList() {
    setStatus('loading');
    setLoadError('');
    setReloadTick((prev) => prev + 1);
  }

  async function handleCreateSubmit(event) {
    event.preventDefault();
    setCreateErrors({});
    setCreateMessage('');
    setActionError('');
    setIsCreating(true);

    try {
      await itemsApi.create({
        name: newName,
        category: newCategory,
        totalQty: newTotalQty,
      });
      setNewName('');
      setNewCategory('');
      setNewTotalQty('1');
      setPage(1);
      setReloadTick((prev) => prev + 1);
    } catch (err) {
      if (err.details && typeof err.details === 'object' && !Array.isArray(err.details)) {
        setCreateErrors(err.details);
      } else {
        setCreateMessage(err.message || 'Unable to add item');
      }
    } finally {
      setIsCreating(false);
    }
  }

  function startEdit(item) {
    setEditingId(item.id);
    setEditName(item.name);
    setEditCategory(item.category);
    setEditTotalQty(String(item.totalQty));
    setEditErrors({});
    setEditMessage('');
    setConfirmDeleteId(null);
    setActionError('');
  }

  function cancelEdit() {
    setEditingId(null);
    setEditErrors({});
    setEditMessage('');
  }

  async function handleEditSubmit(event, itemId) {
    event.preventDefault();
    setEditErrors({});
    setEditMessage('');
    setIsSavingEdit(true);

    try {
      await itemsApi.update(itemId, {
        name: editName,
        category: editCategory,
        totalQty: editTotalQty,
      });
      setEditingId(null);
      setReloadTick((prev) => prev + 1);
    } catch (err) {
      if (err.details && typeof err.details === 'object' && !Array.isArray(err.details)) {
        setEditErrors(err.details);
      } else {
        setEditMessage(err.message || 'Unable to update item');
      }
    } finally {
      setIsSavingEdit(false);
    }
  }

  async function handleConfirmDelete(itemId) {
    setActionError('');
    setDeletingId(itemId);
    try {
      await itemsApi.remove(itemId);
      setConfirmDeleteId(null);
      if (items.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        setReloadTick((prev) => prev + 1);
      }
    } catch (err) {
      setActionError(err.message || 'Unable to delete item');
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  }

  function handleCategoryChange(value) {
    setCategoryFilter(value);
    setPage(1);
  }

  function handleClearFilters() {
    setSearchInput('');
    setSearchQuery('');
    setCategoryFilter('');
    setPage(1);
  }

  const hasFilters = Boolean(searchQuery || categoryFilter);

  return (
    <section className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Equipment</h1>
          <p className={styles.subtitle}>
            Track stock totals and available units in your inventory.
          </p>
        </div>
      </div>

      <section className={styles.card} aria-labelledby="add-item-heading">
        <h2 id="add-item-heading" className={styles.cardTitle}>
          Add Equipment
        </h2>

        {createMessage && (
          <div className={styles.alert} role="alert" style={{ marginBottom: '0.75rem' }}>
            {createMessage}
          </div>
        )}

        <form className={styles.formGrid} onSubmit={handleCreateSubmit} noValidate>
          <div className={styles.field}>
            <label htmlFor="new-item-name" className={styles.label}>
              Item Name
            </label>
            <input
              id="new-item-name"
              type="text"
              placeholder="e.g. Sony A7 IV Camera"
              className={`${styles.input} ${createErrors.name ? styles.inputError : ''}`}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              aria-invalid={Boolean(createErrors.name)}
              aria-describedby={createErrors.name ? 'new-item-name-err' : undefined}
            />
            {createErrors.name && (
              <p id="new-item-name-err" className={styles.fieldError}>
                {createErrors.name}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="new-item-category" className={styles.label}>
              Category
            </label>
            <input
              id="new-item-category"
              type="text"
              placeholder="e.g. Photography"
              className={`${styles.input} ${createErrors.category ? styles.inputError : ''}`}
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              aria-invalid={Boolean(createErrors.category)}
              aria-describedby={createErrors.category ? 'new-item-category-err' : undefined}
            />
            {createErrors.category && (
              <p id="new-item-category-err" className={styles.fieldError}>
                {createErrors.category}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="new-item-qty" className={styles.label}>
              Total Qty
            </label>
            <input
              id="new-item-qty"
              type="number"
              min="1"
              step="1"
              className={`${styles.input} ${createErrors.totalQty ? styles.inputError : ''}`}
              value={newTotalQty}
              onChange={(e) => setNewTotalQty(e.target.value)}
              aria-invalid={Boolean(createErrors.totalQty)}
              aria-describedby={createErrors.totalQty ? 'new-item-qty-err' : undefined}
            />
            {createErrors.totalQty && (
              <p id="new-item-qty-err" className={styles.fieldError}>
                {createErrors.totalQty}
              </p>
            )}
          </div>

          <div className={styles.formSubmitWrap}>
            <button type="submit" className={styles.primaryBtn} disabled={isCreating}>
              {isCreating ? 'Adding...' : 'Add Item'}
            </button>
          </div>
        </form>
      </section>

      <section className={styles.card} aria-label="Search and filter items">
        <div className={styles.filters}>
          <div className={styles.field}>
            <label htmlFor="items-search" className={styles.label}>
              Search
            </label>
            <input
              id="items-search"
              type="search"
              placeholder="Search by item name or category..."
              className={styles.input}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="items-category" className={styles.label}>
              Category
            </label>
            <select
              id="items-category"
              className={styles.select}
              value={categoryFilter}
              onChange={(e) => handleCategoryChange(e.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {hasFilters && (
            <button type="button" className={styles.secondaryBtn} onClick={handleClearFilters}>
              Clear filters
            </button>
          )}
        </div>
      </section>

      {actionError && (
        <div className={styles.alert} role="alert">
          <span>{actionError}</span>
          <button type="button" className={styles.secondaryBtn} onClick={() => setActionError('')}>
            Dismiss
          </button>
        </div>
      )}

      {status === 'loading' && (
        <div className={styles.stateBox} role="status">
          Loading equipment...
        </div>
      )}

      {status === 'error' && (
        <div className={styles.alert} role="alert">
          <span>{loadError}</span>
          <button type="button" className={styles.secondaryBtn} onClick={refreshList}>
            Retry
          </button>
        </div>
      )}

      {status === 'ready' && items.length === 0 && (
        <div className={styles.stateBox}>
          {hasFilters
            ? 'No equipment matches your current search or category filter.'
            : 'No equipment yet. Add your first item above to start tracking stock.'}
        </div>
      )}

      {status === 'ready' && items.length > 0 && (
        <>
          <div className={styles.list}>
            {items.map((item) => (
              <article key={item.id} className={styles.itemCard}>
                {editingId === item.id ? (
                  <form onSubmit={(e) => handleEditSubmit(e, item.id)} noValidate>
                    {editMessage && (
                      <div
                        className={styles.alert}
                        role="alert"
                        style={{ marginBottom: '0.75rem' }}
                      >
                        {editMessage}
                      </div>
                    )}
                    <div className={styles.editForm}>
                      <div className={styles.field}>
                        <label htmlFor={`edit-name-${item.id}`} className={styles.label}>
                          Item Name
                        </label>
                        <input
                          id={`edit-name-${item.id}`}
                          type="text"
                          className={`${styles.input} ${editErrors.name ? styles.inputError : ''}`}
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          aria-invalid={Boolean(editErrors.name)}
                        />
                        {editErrors.name && <p className={styles.fieldError}>{editErrors.name}</p>}
                      </div>

                      <div className={styles.field}>
                        <label htmlFor={`edit-category-${item.id}`} className={styles.label}>
                          Category
                        </label>
                        <input
                          id={`edit-category-${item.id}`}
                          type="text"
                          className={`${styles.input} ${editErrors.category ? styles.inputError : ''}`}
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value)}
                          aria-invalid={Boolean(editErrors.category)}
                        />
                        {editErrors.category && (
                          <p className={styles.fieldError}>{editErrors.category}</p>
                        )}
                      </div>

                      <div className={styles.field}>
                        <label htmlFor={`edit-qty-${item.id}`} className={styles.label}>
                          Total Qty
                        </label>
                        <input
                          id={`edit-qty-${item.id}`}
                          type="number"
                          min="1"
                          step="1"
                          className={`${styles.input} ${editErrors.totalQty ? styles.inputError : ''}`}
                          value={editTotalQty}
                          onChange={(e) => setEditTotalQty(e.target.value)}
                          aria-invalid={Boolean(editErrors.totalQty)}
                        />
                        {editErrors.totalQty && (
                          <p className={styles.fieldError}>{editErrors.totalQty}</p>
                        )}
                      </div>

                      <div className={styles.formSubmitWrap}>
                        <div className={styles.actions}>
                          <button
                            type="submit"
                            className={styles.primaryBtn}
                            disabled={isSavingEdit}
                          >
                            {isSavingEdit ? 'Saving...' : 'Save'}
                          </button>
                          <button
                            type="button"
                            className={styles.secondaryBtn}
                            onClick={cancelEdit}
                            disabled={isSavingEdit}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>
                ) : (
                  <div className={styles.itemRow}>
                    <div className={styles.itemMain}>
                      <h3 className={styles.itemName}>{item.name}</h3>
                      <div className={styles.itemMeta}>
                        <span className={styles.badge}>{item.category}</span>
                        <span
                          className={`${styles.badge} ${
                            item.availableQty > 0 ? styles.stockBadgeOk : styles.stockBadgeLow
                          }`}
                        >
                          {item.availableQty} / {item.totalQty} available
                        </span>
                        {item.loanedQty > 0 && <span>{item.loanedQty} on loan</span>}
                      </div>
                    </div>

                    <div className={styles.actions}>
                      {confirmDeleteId === item.id ? (
                        <>
                          <button
                            type="button"
                            className={styles.dangerBtn}
                            onClick={() => handleConfirmDelete(item.id)}
                            disabled={deletingId === item.id}
                          >
                            {deletingId === item.id ? 'Deleting...' : 'Confirm delete'}
                          </button>
                          <button
                            type="button"
                            className={styles.secondaryBtn}
                            onClick={() => setConfirmDeleteId(null)}
                            disabled={deletingId === item.id}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className={styles.secondaryBtn}
                            onClick={() => startEdit(item)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className={styles.dangerBtn}
                            onClick={() => setConfirmDeleteId(item.id)}
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>

          <div className={styles.pagination}>
            <span className={styles.pageInfo}>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} item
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
