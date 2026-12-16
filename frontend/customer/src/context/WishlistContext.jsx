import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchWishlist, toggleWishlist } from "../services/wishlistService";
import { useAuth } from "./useAuth";
import { WishlistContext } from "./wishlistStore";

export function WishlistProvider({ children }) {
  const { isAuthenticated, token } = useAuth();
  const [wishlistIds, setWishlistIds] = useState([]);

  useEffect(() => {
    if (!isAuthenticated || !token) return undefined;
    let mounted = true;
    fetchWishlist(token)
      .then((res) => {
        if (mounted && Array.isArray(res?.vehicleIds)) {
          setWishlistIds(res.vehicleIds);
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, [isAuthenticated, token]);

  const activeIds = useMemo(
    () => (isAuthenticated ? wishlistIds : []),
    [isAuthenticated, wishlistIds]
  );

  const isWishlisted = useCallback(
    (vehicleId) => activeIds.includes(vehicleId),
    [activeIds]
  );

  const toggleFavourite = useCallback(
    async (vehicleId) => {
      if (!isAuthenticated || !token) {
        return { requiresAuth: true };
      }
      const res = await toggleWishlist(token, vehicleId);
      if (Array.isArray(res?.vehicleIds)) {
        setWishlistIds(res.vehicleIds);
      }
      return res;
    },
    [isAuthenticated, token]
  );

  const refreshWishlist = useCallback(async () => {
    if (!isAuthenticated || !token) return [];
    const res = await fetchWishlist(token);
    if (Array.isArray(res?.vehicleIds)) {
      setWishlistIds(res.vehicleIds);
    }
    return res?.data || [];
  }, [isAuthenticated, token]);

  return (
    <WishlistContext.Provider
      value={{
        wishlistIds: activeIds,
        wishlistCount: activeIds.length,
        isWishlisted,
        toggleFavourite,
        refreshWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}
