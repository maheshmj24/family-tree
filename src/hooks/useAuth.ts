import { useCallback, useEffect, useState } from 'react';
import type { AuthState, AuthUser } from '../types/auth';

export function useAuth(): AuthState & {
  login: () => void;
  logout: () => void;
} {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function checkAuth() {
      try {
        const response = await fetch('/.auth/me');
        if (!response.ok) {
          setUser(null);
          return;
        }
        const data = await response.json();
        const principal = data.clientPrincipal;
        if (principal && principal.userRoles?.includes('authenticated')) {
          setUser({
            identityProvider: principal.identityProvider,
            userId: principal.userId,
            userDetails: principal.userDetails,
            userRoles: principal.userRoles,
          });
        } else {
          setUser(null);
        }
      } catch {
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    }

    checkAuth();
  }, []);

  const login = useCallback(() => {
    window.location.href = '/.auth/login/github?post_login_redirect_uri=/';
  }, []);

  const logout = useCallback(() => {
    window.location.href = '/.auth/logout?post_logout_redirect_uri=/';
  }, []);

  return {
    user,
    isAuthenticated: user !== null,
    isLoading,
    login,
    logout,
  };
}
