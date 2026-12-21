import { useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Switch } from "../components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableSerialCell, TableSerialHead } from "../components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { DeliveryZoneMap, type ZoneCircle } from "../components/DeliveryZoneMap";
import { ConfirmDialog, DataState, Field, PageHeader } from "../components/PageParts";
import { StatusBadge } from "../components/StatusBadge";
import { useAuthSession } from "../components/useAuthSession";
import { useRestaurants } from "../components/RestaurantContext";
import {
  apiDelete,
  apiGet,
  apiPost,
  apiPut,
  errMsg,
  formatMoney,
  fromMinorUnits,
  toMinorUnits,
  unwrapList,
  useAsync,
  type DeliveryZone,
  type Rider,
} from "@/app/utils";

const RIDER_STATUSES = ["AVAILABLE", "ON_ROUTE", "OFFLINE"] as const;

function circleFromRules(rules?: Record<string, unknown> | null): ZoneCircle | null {
  if (!rules || rules.type !== "circle") return null;
  const lat = Number(rules.lat);
  const lng = Number(rules.lng);
  const radiusMeters = Number.isFinite(Number(rules.radiusMeters))
    ? Number(rules.radiusMeters)
    : Number.isFinite(Number(rules.radiusKm))
      ? Number(rules.radiusKm) * 1000
      : NaN;
  if (![lat, lng, radiusMeters].every(Number.isFinite) || radiusMeters <= 0) return null;
  return {
    lat,
    lng,
    radiusMeters,
    label: typeof rules.label === "string" ? rules.label : null,
  };
}

function formatRadius(m: number) {
  if (m >= 1000) return `${(m / 1000).toFixed(m % 1000 === 0 ? 0 : 1)} km`;
  return `${Math.round(m)} m`;
}

export default function Delivery() {
  return (
    <>
      <PageHeader title="Delivery">Zones, fees, and branch riders for order dispatch.</PageHeader>
      <Tabs defaultValue="zones">
        <TabsList>
          <TabsTrigger value="zones">Zones</TabsTrigger>
          <TabsTrigger value="riders">Riders</TabsTrigger>
        </TabsList>
        <TabsContent value="zones" className="mt-4">
          <ZonesPanel />
        </TabsContent>
        <TabsContent value="riders" className="mt-4">
          <RidersPanel />
        </TabsContent>
      </Tabs>
    </>
  );
}

function ZonesPanel() {
  const { selectedId } = useRestaurants();
  const { data, loading, error, reload } = useAsync(
    async () =>
      unwrapList<DeliveryZone>(
        await apiGet(`/tenant/delivery-zones${selectedId ? `?restaurantId=${encodeURIComponent(selectedId)}` : ""}`),
      ),
    [selectedId],
  );
  const [editing, setEditing] = useState<DeliveryZone | "new" | null>(null);
  const [deleting, setDeleting] = useState<DeliveryZone | null>(null);

  const remove = async () => {
    if (!deleting) return;
    try {
      await apiDelete(`/tenant/delivery-zones/${deleting.id}`);
      toast.success("Zone deleted");
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
    setDeleting(null);
  };

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button onClick={() => setEditing("new")} disabled={!selectedId}>
          <Plus /> Add zone
        </Button>
      </div>
      <Card className="overflow-hidden p-0">
        <DataState loading={loading} error={error} empty={!data?.length} emptyMessage="No zones." onRetry={reload}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableSerialHead />
                <TableHead>Name</TableHead>
                <TableHead>Coverage</TableHead>
                <TableHead className="text-right">Fee</TableHead>
                <TableHead className="text-right">Min. order</TableHead>
                <TableHead>ETA</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.map((z, i) => {
                const circle = circleFromRules(z.rules);
                return (
                  <TableRow key={z.id}>
                    <TableSerialCell index={i} />
                    <TableCell className="font-medium">{z.name}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {circle ? `${formatRadius(circle.radiusMeters)} radius` : "—"}
                    </TableCell>
                    <TableCell className="text-right">{formatMoney(z.fee)}</TableCell>
                    <TableCell className="text-right">{formatMoney(z.minimumOrder)}</TableCell>
                    <TableCell>{z.etaMinutes} min</TableCell>
                    <TableCell>
                      <StatusBadge status={z.active ? "ACTIVE" : "INACTIVE"} />
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" onClick={() => setEditing(z)} aria-label="Edit">
                          <Pencil />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => setDeleting(z)} aria-label="Delete">
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </DataState>
      </Card>
      <ZoneDialog restaurantId={selectedId} value={editing} onClose={() => setEditing(null)} onSaved={reload} />
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title={`Delete ${deleting?.name}?`} onConfirm={remove} />
    </>
  );
}

function RidersPanel() {
  const session = useAuthSession();
  const activeBranchId = session?.activeBranch?.id ?? "";
  const riders = useAsync(
    async () => unwrapList<Rider>(await apiGet("/tenant/riders")),
    [activeBranchId],
  );
  const [editing, setEditing] = useState<Rider | "new" | null>(null);
  const [deleting, setDeleting] = useState<Rider | null>(null);

  const remove = async () => {
    if (!deleting) return;
    try {
      await apiDelete(`/tenant/riders/${deleting.id}`);
      toast.success("Rider deactivated");
      riders.reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
    setDeleting(null);
  };

  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Riders for {session?.activeBranch?.name ?? "active branch"}. Assign them on delivery orders.
        </p>
        <Button onClick={() => setEditing("new")} disabled={!activeBranchId}>
          <Plus /> Add rider
        </Button>
      </div>
      <Card className="overflow-hidden p-0">
        <DataState
          loading={riders.loading}
          error={riders.error}
          empty={!riders.data?.length}
          emptyMessage="No riders yet."
          onRetry={riders.reload}
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableSerialHead />
                <TableHead>Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Active</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {riders.data?.map((r, i) => (
                <TableRow key={r.id}>
                  <TableSerialCell index={i} />
                  <TableCell className="font-medium">{r.fullName}</TableCell>
                  <TableCell>{r.phone || "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{r.branch?.name || "—"}</TableCell>
                  <TableCell>
                    <StatusBadge status={r.status} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} />
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => setEditing(r)} aria-label="Edit">
                        <Pencil />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setDeleting(r)} aria-label="Delete">
                        <Trash2 />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataState>
      </Card>
      <RiderDialog
        branchId={activeBranchId}
        value={editing}
        onClose={() => setEditing(null)}
        onSaved={riders.reload}
      />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Deactivate ${deleting?.fullName}?`}
        onConfirm={remove}
      />
    </>
  );
}

function RiderDialog({
  branchId,
  value,
  onClose,
  onSaved,
}: {
  branchId: string;
  value: Rider | "new" | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const edit = value && value !== "new" ? value : null;
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [status, setStatus] = useState<string>("AVAILABLE");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!value) return;
    setFullName(edit?.fullName ?? "");
    setPhone(edit?.phone ?? "");
    setStatus(edit?.status ?? "AVAILABLE");
    setIsActive(edit?.isActive ?? true);
  }, [value, edit]);

  const save = async () => {
    if (!fullName.trim()) {
      toast.error("Name is required");
      return;
    }
    if (!edit && !branchId) {
      toast.error("Select an active branch first");
      return;
    }
    setSaving(true);
    try {
      const body = {
        fullName: fullName.trim(),
        phone: phone.trim() || null,
        status,
        isActive,
      };
      if (edit) await apiPut(`/tenant/riders/${edit.id}`, body);
      else await apiPost("/tenant/riders", { ...body, branchId });
      toast.success("Saved");
      onClose();
      onSaved();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!value} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{edit ? "Edit rider" : "New rider"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Name">
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ali Khan" />
          </Field>
          <Field label="Phone">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+92…" />
          </Field>
          <Field label="Status">
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RIDER_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s === "ON_ROUTE" ? "On route" : s === "AVAILABLE" ? "Available" : "Offline"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={isActive} onCheckedChange={setIsActive} /> Active
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="animate-spin" />} Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ZoneDialog({
  restaurantId,
  value,
  onClose,
  onSaved,
}: {
  restaurantId: string;
  value: DeliveryZone | "new" | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const edit = value && value !== "new" ? value : null;
  const [name, setName] = useState("");
  const [fee, setFee] = useState("");
  const [minimumOrder, setMin] = useState("");
  const [etaMinutes, setEta] = useState("45");
  const [active, setActive] = useState(true);
  const [circle, setCircle] = useState<ZoneCircle | null>(null);
  const [saving, setSaving] = useState(false);
  const mapKey = value === "new" ? "new" : edit?.id ?? "closed";

  useEffect(() => {
    if (!value) return;
    setName(edit?.name ?? "");
    setFee(fromMinorUnits(edit?.fee));
    setMin(fromMinorUnits(edit?.minimumOrder));
    setEta(String(edit?.etaMinutes ?? 45));
    setActive(edit?.active ?? true);
    setCircle(circleFromRules(edit?.rules) ?? null);
  }, [value, edit]);

  const save = async () => {
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }
    if (!circle) {
      toast.error("Place a pin and set radius on the map");
      return;
    }
    if (!edit && !restaurantId) {
      toast.error("Select a restaurant first");
      return;
    }
    setSaving(true);
    try {
      const body = {
        name: name.trim(),
        fee: toMinorUnits(fee),
        minimumOrder: toMinorUnits(minimumOrder),
        etaMinutes: Number(etaMinutes) || 30,
        active,
        rules: {
          type: "circle" as const,
          lat: circle.lat,
          lng: circle.lng,
          radiusMeters: circle.radiusMeters,
          label: circle.label ?? null,
        },
      };
      if (edit) await apiPut(`/tenant/delivery-zones/${edit.id}`, body);
      else await apiPost("/tenant/delivery-zones", { ...body, restaurantId });
      toast.success("Saved");
      onClose();
      onSaved();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!value} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{edit ? "Edit zone" : "New zone"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Name">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Shah Faisal · 3km" />
          </Field>

          {value && <DeliveryZoneMap key={mapKey} value={circle} onChange={setCircle} />}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Fee (PKR)">
              <Input type="number" min="0" step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} />
            </Field>
            <Field label="Min. order (PKR)">
              <Input type="number" min="0" step="0.01" value={minimumOrder} onChange={(e) => setMin(e.target.value)} />
            </Field>
          </div>
          <Field label="ETA (minutes)">
            <Input type="number" min="1" value={etaMinutes} onChange={(e) => setEta(e.target.value)} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={active} onCheckedChange={setActive} /> Active
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="animate-spin" />} Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
