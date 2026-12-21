import { useState } from "react";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { useRestaurants } from "./RestaurantContext";
import { useAuthSession } from "./useAuthSession";
import {
  apiPost,
  errMsg,
  getAuthSession,
  setAuthSession,
  type AuthBranch,
  type AuthSession,
} from "@/app/utils";

type SwitchResponse = {
  access_token: string;
  branches: AuthBranch[];
  activeBranch: AuthBranch | null;
};

export function BranchSelect({ className }: { className?: string }) {
  const { select: selectRestaurant } = useRestaurants();
  const session = useAuthSession();
  const [busy, setBusy] = useState(false);
  const branches = session?.branches ?? [];
  const activeId = session?.activeBranch?.id ?? "";

  const onChange = async (branchId: string) => {
    const current = getAuthSession();
    if (!current || branchId === activeId || busy) return;
    setBusy(true);
    try {
      const res = await apiPost<SwitchResponse>("/tenant/auth/switch-branch", { branchId });
      const next: AuthSession = {
        ...current,
        accessToken: res.access_token,
        branches: res.branches?.length ? res.branches : current.branches,
        activeBranch: res.activeBranch,
      };
      setAuthSession(next);
      if (res.activeBranch?.restaurantId) {
        selectRestaurant(res.activeBranch.restaurantId);
      }
      window.dispatchEvent(new Event("pos-auth-changed"));
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  if (!branches.length) {
    return (
      <Select disabled>
        <SelectTrigger className={className ?? "w-56 bg-card"}>
          <SelectValue placeholder="No branches" />
        </SelectTrigger>
      </Select>
    );
  }

  return (
    <Select value={activeId || undefined} onValueChange={onChange} disabled={busy}>
      <SelectTrigger className={className ?? "w-56 bg-card"}>
        <SelectValue placeholder="Branch" />
      </SelectTrigger>
      <SelectContent>
        {branches.map((b) => (
          <SelectItem key={b.id} value={b.id}>
            {b.restaurantName ? `${b.name} · ${b.restaurantName}` : b.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
