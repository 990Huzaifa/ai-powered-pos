const stripTrailingSlash = (value: string) => value.replace(/\/+$/, "");

export const APP_NAME = import.meta.env.VITE_APP_NAME?.trim() || "AI Powered POS";
export const API_URL = stripTrailingSlash(
  import.meta.env.VITE_API_BASE_URL?.trim() || "http://localhost:3000",
);
export const APP_URL = stripTrailingSlash(
  import.meta.env.VITE_APP_URL?.trim() || "http://localhost:5174",
);
export const PLATFORM_DOMAIN = import.meta.env.VITE_PLATFORM_DOMAIN?.trim() || "pos.com";
export const PUSHER_KEY = import.meta.env.VITE_PUSHER_KEY?.trim() || "";
export const PUSHER_CLUSTER = import.meta.env.VITE_PUSHER_CLUSTER?.trim() || "ap2";
export const SELECTED_RESTAURANT_KEY = "pos_selected_restaurant";
export const SELECTED_BRANCH_KEY = "pos_selected_branch";
