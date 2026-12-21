import { getAuthSession } from "./auth";

export const hasPermission = (code: string) => {
  const role = getAuthSession()?.user?.role;
  if (!role) return false;
  if (role.code === "SUPER_ADMIN" || role.code === "OWNER") return true;
  const permissions = role.permissions ?? [];
  return permissions.some((permission) => permission.code === code);
};
