import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import axiosClient, { getApiErrorMessage } from "../api/axiosClient";
import { userDataContext } from "./contexts";

function UserContext({ children }) {
  const [UserData, setUserData] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const getCurrentUser = useCallback(async () => {
    try {
      const result = await axiosClient.get("/users/me");
      setUserData(result.data?.user || null);
    } catch {
      setUserData(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    axiosClient
      .get("/users/me")
      .then((result) => {
        if (active) setUserData(result.data?.user || null);
      })
      .catch(() => {
        if (active) setUserData(null);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const favoriteIds = useMemo(() => {
    const favs = UserData?.favorites || [];
    return new Set(favs.map((item) => String(item?._id || item)));
  }, [UserData]);

  const toggleFavorite = useCallback(
    async (listingId) => {
      if (!UserData) {
        toast.error("Please log in to save favorites");
        return false;
      }
      try {
        const res = await axiosClient.post(`/users/me/favorites/${listingId}`);
        await getCurrentUser();
        toast.success(
          res.data.favorited ? "Added to wishlist" : "Removed from wishlist",
        );
        return res.data.favorited;
      } catch (error) {
        toast.error(getApiErrorMessage(error, "Could not update wishlist"));
        return false;
      }
    },
    [UserData, getCurrentUser],
  );

  const value = {
    UserData,
    setUserData,
    authLoading,
    getCurrentUser,
    favoriteIds,
    toggleFavorite,
  };

  return (
    <userDataContext.Provider value={value}>{children}</userDataContext.Provider>
  );
}

export default UserContext;
