import { useEffect, useMemo, useRef, useState } from "react";
import {
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  Plug,
  PlugZap,
  RefreshCw,
  Unplug,
} from "lucide-react";
import { toast } from "sonner";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableSerialCell, TableSerialHead } from "../components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { DataState, Field, PageHeader } from "../components/PageParts";
import { StatusBadge } from "../components/StatusBadge";
import { useLimits } from "../components/LimitsContext";
import { useRestaurants } from "../components/RestaurantContext";
import {
  apiGet,
  apiPost,
  apiPut,
  errMsg,
  formatDate,
  unwrapList,
  useAsync,
  type Branch,
} from "@/app/utils";

type WhatsappAccount = {
  id: string;
  status: string;
  session?: string;
  phoneNumberId: string;
  displayPhone: string;
  lastHealthAt?: string | null;
  branchId?: string;
  branchName?: string;
  restaurantId?: string;
  restaurantName?: string;
};

type WhatsappConfig = {
  provider: string;
  enabled: boolean;
  baseUrl: string | null;
  webhookPath: string;
  missing?: string[];
};

type QrResponse = {
  session: string;
  status: string;
  qr: string | null;
  account: WhatsappAccount;
};

type NumberDialogState =
  | { mode: "add"; branch?: Branch | null }
  | { mode: "edit"; account: WhatsappAccount; branch: Branch }
  | null;

export default function WhatsAppPage() {
  const { restaurants, selectedId, select } = useRestaurants();
  const { atLimit } = useLimits();
  const whatsappLimitReached = atLimit("WHATSAPP");
  const [numberDialog, setNumberDialog] = useState<NumberDialogState>(null);
  const [qrAccount, setQrAccount] = useState<WhatsappAccount | null>(null);

  const branches = useAsync(
    async () => {
      const params = new URLSearchParams();
      if (selectedId) params.set("restaurantId", selectedId);
      const qs = params.toString();
      return unwrapList<Branch>(await apiGet(qs ? `/tenant/branches?${qs}` : "/tenant/branches"));
    },
    [selectedId],
  );

  const accounts = useAsync(
    async () => {
      const params = new URLSearchParams();
      if (selectedId) params.set("restaurantId", selectedId);
      const qs = params.toString();
      return unwrapList<WhatsappAccount>(
        await apiGet(qs ? `/tenant/whatsapp/accounts?${qs}` : "/tenant/whatsapp/accounts"),
      );
    },
    [selectedId],
  );

  const config = useAsync(() => apiGet<WhatsappConfig>("/tenant/whatsapp/config"), []);

  const byBranch = useMemo(() => {
    const map = new Map<string, WhatsappAccount>();
    for (const a of accounts.data ?? []) {
      if (a.branchId) map.set(a.branchId, a);
    }
    return map;
  }, [accounts.data]);

  const branchesWithoutNumber = useMemo(
    () => (branches.data ?? []).filter((b) => !byBranch.has(b.id)),
    [branches.data, byBranch],
  );

  const reload = async () => {
    await Promise.all([branches.reload(), accounts.reload(), config.reload()]);
  };

  const openAdd = (branch?: Branch) => {
    setNumberDialog({ mode: "add", branch: branch ?? null });
  };

  const openEdit = (branch: Branch, account: WhatsappAccount) => {
    setNumberDialog({ mode: "edit", branch, account });
  };

  const reconnect = async (account: WhatsappAccount) => {
    try {
      await apiPost(`/tenant/whatsapp/accounts/${account.id}/reconnect`, {});
      toast.success("Session restarted — scan QR if asked");
      setQrAccount(account);
      await accounts.reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const disconnect = async (account: WhatsappAccount) => {
    try {
      await apiPut(`/tenant/whatsapp/accounts/${account.id}/disconnect`);
      toast.success("Disconnected");
      await accounts.reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <>
      <PageHeader
        title="WhatsApp"
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => openAdd()}
              disabled={!config.data?.enabled || branchesWithoutNumber.length === 0 || whatsappLimitReached}
            >
              <Plus /> Add number
            </Button>
            <Button variant="outline" size="icon" onClick={reload} aria-label="Refresh">
              <RefreshCw />
            </Button>
          </div>
        }
      >
        {whatsappLimitReached
          ? "WhatsApp limit reached."
          : "Connect each branch via WAHA (QR scan). No Meta Cloud API."}
      </PageHeader>

      {config.data && !config.data.enabled ? (
        <Card className="mb-4 border-dashed p-4 text-sm text-muted-foreground">
          WAHA is not configured yet. Add{" "}
          {(config.data.missing ?? ["WAHA_BASE_URL", "WAHA_API_KEY", "PUBLIC_API_URL"]).join(", ")}{" "}
          to the API <code className="text-foreground">.env</code>, then restart the API.
        </Card>
      ) : null}

      <div className="mb-4">
        <Select value={selectedId || undefined} onValueChange={select}>
          <SelectTrigger className="w-64 bg-card">
            <SelectValue placeholder="Brand" />
          </SelectTrigger>
          <SelectContent>
            {restaurants.map((r) => (
              <SelectItem key={r.id} value={r.id}>
                {r.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card className="overflow-hidden p-0">
        <DataState
          loading={branches.loading || accounts.loading}
          error={branches.error || accounts.error}
          empty={!branches.data?.length}
          emptyMessage="No branches."
          onRetry={reload}
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableSerialHead />
                <TableHead>Branch</TableHead>
                <TableHead>WhatsApp number</TableHead>
                <TableHead>Session</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last check</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {branches.data?.map((b, i) => {
                const account = byBranch.get(b.id);
                return (
                  <TableRow key={b.id}>
                    <TableSerialCell index={i} />
                    <TableCell className="font-medium">{b.name}</TableCell>
                    <TableCell>{account?.displayPhone || "-"}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {account?.session || account?.phoneNumberId || "-"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={account?.status ?? "DISCONNECTED"} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {account?.lastHealthAt ? formatDate(account.lastHealthAt) : "-"}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {account ? (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEdit(b, account)}
                              aria-label="Edit number"
                            >
                              <Pencil />
                            </Button>
                            {account.status !== "ACTIVE" ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setQrAccount(account)}
                              >
                                QR
                              </Button>
                            ) : null}
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => reconnect(account)}
                              aria-label="Reconnect"
                            >
                              <PlugZap />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => disconnect(account)}
                              aria-label="Disconnect"
                            >
                              <Unplug />
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => openAdd(b)}
                            disabled={!config.data?.enabled || whatsappLimitReached}
                          >
                            <Plus /> Add number
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </DataState>
      </Card>

      <NumberDialog
        state={numberDialog}
        branches={branchesWithoutNumber}
        enabled={!!config.data?.enabled}
        onClose={() => setNumberDialog(null)}
        onSaved={async (account, showQr) => {
          setNumberDialog(null);
          await accounts.reload();
          if (showQr && account.status !== "ACTIVE") {
            setQrAccount(account);
          }
        }}
      />

      <QrDialog
        account={qrAccount}
        onClose={() => setQrAccount(null)}
        onActive={async () => {
          setQrAccount(null);
          await accounts.reload();
        }}
      />
    </>
  );
}

function NumberDialog({
  state,
  branches,
  enabled,
  onClose,
  onSaved,
}: {
  state: NumberDialogState;
  branches: Branch[];
  enabled: boolean;
  onClose: () => void;
  onSaved: (account: WhatsappAccount, showQr: boolean) => void;
}) {
  const isEdit = state?.mode === "edit";
  const [branchId, setBranchId] = useState("");
  const [displayPhone, setDisplayPhone] = useState("");
  const [session, setSession] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!state) return;
    if (state.mode === "edit") {
      setBranchId(state.branch.id);
      setDisplayPhone(state.account.displayPhone || "");
      setSession(state.account.session || state.account.phoneNumberId || "");
      return;
    }
    setBranchId(state.branch?.id || "");
    setDisplayPhone("");
    setSession("");
  }, [state]);

  const save = async () => {
    if (!state) return;
    if (!displayPhone.trim()) {
      toast.error("Enter WhatsApp number");
      return;
    }

    setSaving(true);
    try {
      if (state.mode === "edit") {
        const account = await apiPut<WhatsappAccount>(
          `/tenant/whatsapp/accounts/${state.account.id}`,
          {
            displayPhone: displayPhone.trim(),
            ...(session.trim() ? { session: session.trim() } : {}),
          },
        );
        toast.success("Number updated");
        onSaved(account, false);
        return;
      }

      const selectedBranchId = branchId || state.branch?.id;
      if (!selectedBranchId) {
        toast.error("Select a branch");
        return;
      }
      const account = await apiPost<WhatsappAccount>("/tenant/whatsapp/accounts/connect", {
        branchId: selectedBranchId,
        displayPhone: displayPhone.trim(),
        ...(session.trim() ? { session: session.trim() } : {}),
      });
      toast.success("Number added — scan QR to finish");
      onSaved(account, true);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const titleBranch =
    state?.mode === "edit"
      ? state.branch.name
      : state?.branch?.name || "branch";

  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageCircle className="size-5" />
            {isEdit ? "Edit number" : "Add number"}
            {state ? ` · ${titleBranch}` : ""}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {isEdit
              ? "Update the WhatsApp number shown for this branch. Change session only if you need a different WAHA session."
              : "Add a WhatsApp number for a branch, then scan the QR with the phone app."}
          </p>

          {state?.mode === "add" && !state.branch ? (
            <Field label="Branch">
              <Select value={branchId || undefined} onValueChange={setBranchId}>
                <SelectTrigger className="bg-card">
                  <SelectValue placeholder="Select branch" />
                </SelectTrigger>
                <SelectContent>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ) : null}

          <Field label="WhatsApp number">
            <Input
              value={displayPhone}
              onChange={(e) => setDisplayPhone(e.target.value)}
              placeholder="+92 3xx xxx xxxx"
              autoFocus
            />
          </Field>
          <Field label="Session name (optional)">
            <Input
              value={session}
              onChange={(e) => setSession(e.target.value)}
              placeholder={isEdit ? "WAHA session" : "Auto-generated if empty"}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={save}
            disabled={saving || (!isEdit && !enabled)}
          >
            {saving ? <Loader2 className="animate-spin" /> : isEdit ? <Pencil /> : <Plug />}
            {isEdit ? "Save" : "Add & connect"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function QrDialog({
  account,
  onClose,
  onActive,
}: {
  account: WhatsappAccount | null;
  onClose: () => void;
  onActive: () => void;
}) {
  const [qr, setQr] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const doneRef = useRef(false);

  const loadQrOnce = async () => {
    if (!account) return;
    setLoading(true);
    try {
      const data = await apiGet<QrResponse>(`/tenant/whatsapp/accounts/${account.id}/qr`);
      setStatus(data.status);
      if (data.qr) setQr(data.qr);
      if (data.status === "WORKING") {
        doneRef.current = true;
        toast.success("WhatsApp connected");
        onActive();
      }
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!account) {
      setQr(null);
      setStatus("");
      doneRef.current = false;
      return;
    }
    doneRef.current = false;
    void loadQrOnce();

    // Only poll session status — do NOT re-fetch QR (that rotates the code).
    const timer = window.setInterval(() => {
      if (doneRef.current) return;
      void (async () => {
        try {
          const data = await apiGet<{ status: string }>(
            `/tenant/whatsapp/accounts/${account.id}/session`,
          );
          setStatus(data.status);
          if (data.status === "WORKING") {
            doneRef.current = true;
            toast.success("WhatsApp connected");
            onActive();
          }
        } catch {
          // ignore poll errors
        }
      })();
    }, 8000);

    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account?.id]);

  return (
    <Dialog open={!!account} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Scan QR · {account?.displayPhone}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col items-center gap-3 py-2">
          <p className="text-sm text-muted-foreground">
            Status: <span className="text-foreground font-medium">{status || "…"}</span>
          </p>
          {loading && !qr ? <Loader2 className="size-8 animate-spin text-muted-foreground" /> : null}
          {qr ? (
            <img src={qr} alt="WhatsApp QR" className="size-56 rounded-md border bg-white p-2" />
          ) : !loading ? (
            <p className="text-sm text-muted-foreground">No QR yet — tap Refresh QR once.</p>
          ) : null}
          <p className="text-xs text-muted-foreground text-center">
            Keep this QR on screen and scan it. Only tap Refresh if WhatsApp says the code expired.
          </p>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button type="button" onClick={loadQrOnce} disabled={loading}>
            {loading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            Refresh QR
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
