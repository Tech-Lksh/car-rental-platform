import { useCallback, useEffect, useState } from "react";
import { fetchMyNotifications } from "../services/notificationService";
import { useAuth } from "./useAuth";
import { NotificationContext } from "./notificationStore";

export function NotificationProvider({ children }) {
  const { isAuthenticated, token } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!isAuthenticated || !token) return undefined;
    let mounted = true;
    fetchMyNotifications(token, "all")
      .then((res) => {
        if (mounted && typeof res?.unreadCount === "number") {
          setUnreadCount(res.unreadCount);
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, [isAuthenticated, token]);

  const refreshUnreadCount = useCallback(async () => {
    if (!isAuthenticated || !token) return 0;
    try {
      const res = await fetchMyNotifications(token, "all");
      if (typeof res?.unreadCount === "number") {
        setUnreadCount(res.unreadCount);
        return res.unreadCount;
      }
    } catch {
      // Ignore refresh error silently
    }
    return 0;
  }, [isAuthenticated, token]);

  return (
    <NotificationContext.Provider
      value={{
        unreadCount: isAuthenticated ? unreadCount : 0,
        setUnreadCount,
        refreshUnreadCount,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}
