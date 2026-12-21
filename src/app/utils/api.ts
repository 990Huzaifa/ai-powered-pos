import { buildApiUrl } from "./helper";
import { clearAuthSession, getAuthToken } from "./auth";

type ApiJsonInit = Omit<RequestInit, "body"> & {
  auth?: boolean;
  json?: unknown;
  body?: BodyInit | null;
};

export async function apiJson<T>(path: string, init: ApiJsonInit = {}) {
  const { auth, json, ...rest } = init;
  const headers = new Headers(rest.headers);

  if (auth !== false) {
    const token = getAuthToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }

  let body = rest.body;
  if (json !== undefined) {
    body = JSON.stringify(json);
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(buildApiUrl(path), { ...rest, body, headers });
  } catch {
    throw new Error("Cannot reach API. Is the server running?");
  }

  const raw = await response.text();
  let data: unknown = null;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = raw;
    }
  }

  if (response.status === 401 && auth !== false) {
    clearAuthSession();
    if (typeof window !== "undefined" && window.location.pathname !== "/login") {
      window.location.assign("/login");
    }
  }

  if (!response.ok) {
    let message = "";
    if (data && typeof data === "object") {
      const obj = data as { message?: unknown; error?: unknown };
      const m = obj.message ?? obj.error;
      message = Array.isArray(m) ? m.join(", ") : m ? String(m) : "";
    }
    throw new Error(message || `Request failed (${response.status})`);
  }

  return data as T;
}

export const apiGet = <T,>(path: string) => apiJson<T>(path);
export const apiPost = <T,>(path: string, json?: unknown) => apiJson<T>(path, { method: "POST", json });
export const apiPut = <T,>(path: string, json?: unknown) => apiJson<T>(path, { method: "PUT", json });
export const apiPatch = <T,>(path: string, json?: unknown) => apiJson<T>(path, { method: "PATCH", json });
export const apiDelete = <T,>(path: string) => apiJson<T>(path, { method: "DELETE" });

/** Multipart upload (do not set Content-Type — browser sets boundary). */
export const apiUpload = <T,>(path: string, formData: FormData) =>
  apiJson<T>(path, { method: "POST", body: formData });
