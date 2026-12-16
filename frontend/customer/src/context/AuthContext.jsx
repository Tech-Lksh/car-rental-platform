import { useCallback, useEffect, useState } from "react";
import {
  getJwtRemainingMs,
  isJwtExpired,
  refreshAuthSession,
  setAuthHandlers,
} from "../services/apiClient";
import {
  getStoredSession,
  logoutUser,
  saveSession,
} from "../services/authService";
import { AuthContext } from "./authStore";

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => getStoredSession());
  const [expiredNotice, setExpiredNotice] = useState(false);

  const loginSession = useCallback((data) => {
    const next = {
      token: data.token,
      user: data.user,
    };
    saveSession(next);
    setSession(next);
    setExpiredNotice(false);
  }, []);

  const updateUser = useCallback((updatedUser) => {
    setSession((prev) => {
      if (!prev) return prev;
      const next = {
        ...prev,
        user: { ...prev.user, ...updatedUser },
      };
      saveSession(next);
      return next;
    });
  }, []);

  const handleSessionExpired = useCallback(() => {
    saveSession(null);
    setSession(null);
    setExpiredNotice(true);
  }, []);

  const logout = useCallback(() => {
    logoutUser().catch(() => {});
    saveSession(null);
    setSession(null);
    setExpiredNotice(false);
  }, []);

  useEffect(() => {
    setAuthHandlers({
      expectedRole: null,
      onSessionRefreshed: (data) => {
        const next = { token: data.token, user: data.user };
        saveSession(next);
        setSession(next);
      },
      onSessionExpired: handleSessionExpired,
    });
    return () => {
      setAuthHandlers({
        expectedRole: null,
        onSessionRefreshed: null,
        onSessionExpired: null,
      });
    };
  }, [handleSessionExpired]);

  useEffect(() => {
    if (!session?.token) return undefined;

    const remainingMs = getJwtRemainingMs(session.token);
    if (remainingMs <= 5000) {
      refreshAuthSession().catch(() => {});
      return undefined;
    }

    const timer = window.setTimeout(() => {
      refreshAuthSession().catch(() => {});
    }, Math.max(1000, remainingMs - 5000));

    const handleFocus = () => {
      if (isJwtExpired(session.token, 5000)) {
        refreshAuthSession().catch(() => {});
      }
    };

    window.addEventListener("focus", handleFocus);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", handleFocus);
    };
  }, [session?.token]);

  return (
    <AuthContext.Provider
      value={{
        user: session?.user || null,
        token: session?.token || null,
        isAuthenticated: Boolean(session?.token && session?.user),
        expiredNotice,
        clearExpiredNotice: () => setExpiredNotice(false),
        loginSession,
        updateUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
