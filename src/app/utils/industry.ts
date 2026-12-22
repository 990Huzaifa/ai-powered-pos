import { getAuthSession } from "./auth";

export const tenantIndustry = () =>
  getAuthSession()?.master?.tenant?.industryType ||
  getAuthSession()?.tenant?.industryType ||
  "RESTAURANT";

export const isSalonTenant = () => tenantIndustry() === "SALOON";
