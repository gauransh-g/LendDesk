import { useCallback, useEffect, useState } from 'react';
import { authApi } from '../api/auth.js';
import { AuthContext } from './authContext.js';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [sessionCheckTick, setSessionCheckTick] = useState(0);

  useEffect(() => {
    let ignore = false;

    async function loadSession() {
      try {
        const data = await authApi.me();
        if (!ignore) {
          setUser(data.user);
          setAuthError('');
        }
      } catch (err) {
        if (!ignore) {
          if (err.status === 401) {
            setUser(null);
            setAuthError('');
          } else {
            setAuthError(err.message || 'Could not verify your session.');
          }
        }
      } finally {
        if (!ignore) {
          setIsLoading(false);
        }
      }
    }

    loadSession();
    return () => {
      ignore = true;
    };
  }, [sessionCheckTick]);

  const retrySession = useCallback(() => {
    setIsLoading(true);
    setAuthError('');
    setSessionCheckTick((prev) => prev + 1);
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await authApi.login(credentials);
    setUser(data.user);
    setAuthError('');
    return data.user;
  }, []);

  const register = useCallback(async (details) => {
    const data = await authApi.register(details);
    setUser(data.user);
    setAuthError('');
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
    setAuthError('');
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        authError,
        login,
        register,
        logout,
        retrySession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
