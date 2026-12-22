import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import {
  apiGet,
  apiPost,
  getAuthSession,
  isAuthenticated,
  SELECTED_RESTAURANT_KEY,
  setAuthSession,
  type AuthBranch,
  type AuthTenant,
  type AuthUser,
  type TenantLimits,
  type TenantMaster,
} from "@/app/utils";

type MeResponse = AuthUser & {
  tenant?: AuthTenant;
  branches?: AuthBranch[];
  activeBranch?: AuthBranch | null;
};

type SwitchResponse = {
  access_token: string;
  branches: AuthBranch[];
  activeBranch: AuthBranch | null;
};

export function RequireAuth() {
  const location = useLocation();
  const session = getAuthSession();
  const hasBranchSession = Boolean(session?.activeBranch?.id && session.branches?.length);
  const [ready, setReady] = useState(hasBranchSession);

  useEffect(() => {
    if (!isAuthenticated()) return;
    const current = getAuthSession();
    if (!current) return;

    let cancelled = false;
    void (async () => {
      try {
        const me = await apiGet<MeResponse>("/tenant/me");
        if (cancelled) return;

        const { tenant, branches, activeBranch, ...user } = me;
        let accessToken = current.accessToken;
        let nextBranches = branches ?? current.branches ?? [];
        let nextActive = activeBranch ?? current.activeBranch ?? null;

        const needsSwitch =
          !!nextActive?.id &&
          (!current.activeBranch?.id || nextActive.id !== current.activeBranch.id);

        if (needsSwitch && nextActive?.id) {
          try {
            const switched = await apiPost<SwitchResponse>("/tenant/auth/switch-branch", {
              branchId: nextActive.id,
            });
            accessToken = switched.access_token;
            nextBranches = switched.branches?.length ? switched.branches : nextBranches;
            nextActive = switched.activeBranch;
          } catch {
            // keep /me branch info if switch fails
          }
        }

        if (nextActive?.restaurantId) {
          localStorage.setItem(SELECTED_RESTAURANT_KEY, nextActive.restaurantId);
        }
        let limits = current.limits ?? null;
        let master = current.master ?? null;
        try {
          limits = await apiGet<TenantLimits>("/tenant/limits");
        } catch {
          // keep stored limits if refresh fails
        }
        try {
          master = await apiGet<TenantMaster>("/tenant/master");
        } catch {
          // keep stored master data if refresh fails
        }
        setAuthSession({
          ...current,
          accessToken,
          user: (user.email ? user : current.user) as AuthUser,
          tenant: { ...(tenant ?? current.tenant), ...(master?.tenant ?? {}) },
          branches: nextBranches,
          activeBranch: nextActive,
          limits,
          master,
        });
        window.dispatchEvent(new Event("pos-auth-changed"));
      } catch {
        // keep existing session
      } finally {
        if (!cancelled) setReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (!isAuthenticated()) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!ready) return null;
  return <Outlet />;
}
