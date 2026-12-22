export type AuthPermission = {
  id?: number | string;
  code: string;
  name?: string;
};

export type AuthRole = {
  id: string;
  code: string;
  name: string;
  permissions?: AuthPermission[];
};

export type AuthUser = {
  id: string;
  email: string;
  fullName: string;
  isActive?: boolean;
  role?: AuthRole;
};

export type AuthTenant = {
  id?: string;
  code?: string;
  name?: string;
  email?: string;
  industryType?: string;
  status?: string;
  [key: string]: unknown;
};

export type AuthBranch = {
  id: string;
  name: string;
  code: string;
  address?: string;
  contactPhone?: string | null;
  status?: string;
  isDefault?: boolean;
  restaurantId?: string;
  restaurantName?: string;
};

export type AuthSession = {
  accessToken: string;
  user: AuthUser;
  tenant: AuthTenant;
  branches: AuthBranch[];
  activeBranch: AuthBranch | null;
  signedInAt: string;
  limits?: import("./types").TenantLimits | null;
  master?: import("./types").TenantMaster | null;
};

export const AUTH_STORAGE_KEY = "pos_tenant_auth";

export const getAuthSession = (): AuthSession | null => {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (!parsed?.accessToken || !parsed.user || !parsed.tenant) return null;
    return {
      accessToken: parsed.accessToken,
      user: parsed.user,
      tenant: parsed.tenant,
      branches: parsed.branches ?? [],
      activeBranch: parsed.activeBranch ?? null,
      signedInAt: parsed.signedInAt ?? new Date().toISOString(),
      limits: parsed.limits ?? null,
      master: parsed.master ?? null,
    };
  } catch {
    return null;
  }
};

export const getAuthToken = () => getAuthSession()?.accessToken ?? "";

export const isAuthenticated = () => Boolean(getAuthToken());

export const setAuthSession = (session: AuthSession) => {
  window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
};

export const clearAuthSession = () => {
  window.localStorage.removeItem(AUTH_STORAGE_KEY);
};
