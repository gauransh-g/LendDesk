import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../hooks/useAuth.js';
import styles from './AuthPage.module.css';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setFieldErrors({});
    setFormError('');
    setIsSubmitting(true);

    try {
      await login({ email, password });
      navigate('/', { replace: true });
    } catch (err) {
      if (err.details && typeof err.details === 'object' && !Array.isArray(err.details)) {
        setFieldErrors(err.details);
      }
      setFormError(err.message || 'Unable to sign in');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <p className={styles.brand}>LendDesk</p>
        <h1 className={styles.title}>Sign in</h1>
        <p className={styles.subtitle}>Manage your equipment inventory and active loans.</p>

        {formError && !Object.keys(fieldErrors).length && (
          <div className={styles.formAlert} role="alert">
            {formError}
          </div>
        )}

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <div className={styles.field}>
            <label htmlFor="login-email" className={styles.label}>
              Email
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              className={`${styles.input} ${fieldErrors.email ? styles.inputError : ''}`}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
            />
            {fieldErrors.email && (
              <p id="login-email-error" className={styles.fieldError}>
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="login-password" className={styles.label}>
              Password
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              className={`${styles.input} ${fieldErrors.password ? styles.inputError : ''}`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
            />
            {fieldErrors.password && (
              <p id="login-password-error" className={styles.fieldError}>
                {fieldErrors.password}
              </p>
            )}
          </div>

          <button type="submit" className={styles.submitBtn} disabled={isSubmitting}>
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className={styles.footer}>
          New to LendDesk? <Link to="/register">Create an account</Link>
        </p>

        <div className={styles.demoBox}>
          <span>
            Trying the demo? Use <strong>demo@lenddesk.app</strong> / <strong>DemoPass123!</strong>{' '}
            (seeded via <code>npm run seed</code>).
          </span>
          <button
            type="button"
            className={styles.demoBtn}
            onClick={() => {
              setEmail('demo@lenddesk.app');
              setPassword('DemoPass123!');
              setFieldErrors({});
              setFormError('');
            }}
          >
            Fill demo credentials
          </button>
        </div>
      </section>
    </main>
  );
}
