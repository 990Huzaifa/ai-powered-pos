import { useEffect, useState } from "react";
import { getAuthSession, type AuthSession } from "@/app/utils";

export function useAuthSession() {
  const [session, setSession] = useState<AuthSession | null>(() => getAuthSession());

  useEffect(() => {
    const sync = () => setSession(getAuthSession());
    window.addEventListener("pos-auth-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("pos-auth-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return session;
}
