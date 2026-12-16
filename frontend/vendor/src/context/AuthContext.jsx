import { useCallback, useEffect, useState } from "react";
import {
  getJwtRemainingMs,
  isJwtExpired,
  refreshAuthSession,
  setAuthHandlers,
} from "../services/apiClient";
import {
  getStoredSession,
  logoutVendor,
  saveSession,
} from "../services/vendorService";
import { AuthContext } from "./authStore";

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => {
    const stored = getStoredSession();
    if (!stored?.token || !stored?.user) return null;
    if (stored.user.role !== "vendor") {
      saveSession(null);
      return null;
    }
    return stored;
  });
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

  const handleSessionExpired = useCallback(() => {
    saveSession(null);
    setSession(null);
    setExpiredNotice(true);
  }, []);

  const logout = useCallback(() => {
    logoutVendor().catch(() => {});
    saveSession(null);
    setSession(null);
    setExpiredNotice(false);
  }, []);

  useEffect(() => {
    setAuthHandlers({
      expectedRole: "vendor",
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

    const handleVisibilityOrFocus = () => {
      if (isJwtExpired(session.token, 5000)) {
        refreshAuthSession().catch(() => {});
      }
    };

    window.addEventListener("focus", handleVisibilityOrFocus);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", handleVisibilityOrFocus);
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
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
