import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '../hooks/useAuth.js';
import styles from './Layout.module.css';

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  async function handleLogout() {
    setIsLoggingOut(true);
    setLogoutError('');
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (err) {
      setLogoutError(err.message || 'Could not log out. Please try again.');
      setIsLoggingOut(false);
    }
  }

  function linkClass({ isActive }) {
    return isActive ? `${styles.navLink} ${styles.navLinkActive}` : styles.navLink;
  }

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <div className={styles.brandGroup}>
            <Link to="/" className={styles.brand}>
              LendDesk
            </Link>
            <nav className={styles.nav} aria-label="Main navigation">
              <NavLink to="/" end className={linkClass}>
                Dashboard
              </NavLink>
              <NavLink to="/items" className={linkClass}>
                Items
              </NavLink>
              <NavLink to="/loans" className={linkClass}>
                Loans
              </NavLink>
            </nav>
          </div>

          <div className={styles.userGroup}>
            <span className={styles.userName}>{user?.name}</span>
            <button
              type="button"
              className={styles.logoutBtn}
              onClick={handleLogout}
              disabled={isLoggingOut}
            >
              {isLoggingOut ? 'Signing out...' : 'Log out'}
            </button>
          </div>
        </div>
      </header>

      <main className={styles.main}>
        {logoutError && (
          <div className={styles.errorBanner} role="alert">
            {logoutError}
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}
