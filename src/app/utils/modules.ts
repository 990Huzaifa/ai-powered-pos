import { getAuthSession } from "./auth";

export const FBR_MODULE_KEY = "FBR_SALES_TAX";

export function hasTenantModule(key: string) {
  const modules = getAuthSession()?.master?.modules ?? [];
  return modules.some((row) => row.key === key && row.enabled);
}

export function hasFbrModule() {
  return hasTenantModule(FBR_MODULE_KEY);
}
