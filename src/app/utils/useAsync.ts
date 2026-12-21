import { useCallback, useEffect, useRef, useState } from "react";

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = [], enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState("");
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const seq = useRef(0);

  const reload = useCallback(async (opts?: { silent?: boolean } | unknown) => {
    const silent = Boolean(
      opts && typeof opts === "object" && "silent" in opts && (opts as { silent?: unknown }).silent === true,
    );
    const id = ++seq.current;
    if (!silent) setLoading(true);
    setError("");
    try {
      const result = await fnRef.current();
      if (id === seq.current) setData(result);
    } catch (err) {
      if (id === seq.current && !silent) {
        setError(err instanceof Error ? err.message : "Something went wrong");
      }
    } finally {
      if (id === seq.current && !silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);

  return { data, loading, error, reload, setData };
}

export const errMsg = (err: unknown) => (err instanceof Error ? err.message : "Something went wrong");
