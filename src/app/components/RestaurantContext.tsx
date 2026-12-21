import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { apiGet, unwrapList, SELECTED_RESTAURANT_KEY, type Restaurant } from "@/app/utils";

type RestaurantCtx = {
  restaurants: Restaurant[];
  loading: boolean;
  error: string;
  selectedId: string;
  selected: Restaurant | null;
  select: (id: string) => void;
  reload: () => Promise<void>;
};

const Ctx = createContext<RestaurantCtx | null>(null);

export function RestaurantProvider({ children }: { children: ReactNode }) {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState(() => localStorage.getItem(SELECTED_RESTAURANT_KEY) ?? "");

  const select = useCallback((id: string) => {
    setSelectedId(id);
    localStorage.setItem(SELECTED_RESTAURANT_KEY, id);
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const list = unwrapList<Restaurant>(await apiGet("/tenant/restaurants"));
      setRestaurants(list);
      setSelectedId((current) => {
        const next = list.some((r) => r.id === current) ? current : (list[0]?.id ?? "");
        if (next) localStorage.setItem(SELECTED_RESTAURANT_KEY, next);
        else localStorage.removeItem(SELECTED_RESTAURANT_KEY);
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load restaurants");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const value = useMemo<RestaurantCtx>(
    () => ({
      restaurants,
      loading,
      error,
      selectedId,
      selected: restaurants.find((r) => r.id === selectedId) ?? null,
      select,
      reload,
    }),
    [restaurants, loading, error, selectedId, select, reload],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useRestaurants() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useRestaurants must be used inside RestaurantProvider");
  return ctx;
}
