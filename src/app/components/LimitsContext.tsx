import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { apiGet, getAuthSession, setAuthSession, type TenantLimits } from "@/app/utils";

type LimitsCtx = {
  data: TenantLimits | null;
  loading: boolean;
  reload: () => Promise<void>;
  remaining: (key: string) => number | null;
  atLimit: (key: string) => boolean;
};

const Ctx = createContext<LimitsCtx | null>(null);

export function LimitsProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<TenantLimits | null>(() => getAuthSession()?.limits ?? null);
  const [loading, setLoading] = useState(!data);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const next = await apiGet<TenantLimits>("/tenant/limits");
      setData(next);
      const session = getAuthSession();
      if (session) {
        setAuthSession({ ...session, limits: next });
        window.dispatchEvent(new Event("pos-auth-changed"));
      }
    } catch {
      setData((current) => current);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const remaining = useCallback(
    (key: string) => data?.limits.find((row) => row.key === key)?.remaining ?? null,
    [data],
  );

  const atLimit = useCallback(
    (key: string) => {
      const left = remaining(key);
      return left !== null && left <= 0;
    },
    [remaining],
  );

  const value = useMemo<LimitsCtx>(
    () => ({ data, loading, reload, remaining, atLimit }),
    [data, loading, reload, remaining, atLimit],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLimits() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useLimits must be used inside LimitsProvider");
  return ctx;
}
