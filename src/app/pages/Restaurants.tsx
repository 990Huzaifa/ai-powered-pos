import { useEffect, useState } from "react";
import { Clock, Loader2, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Switch } from "../components/ui/switch";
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
  unwrapList,
  useAsync,
  type Restaurant,
  type RestaurantHour,
} from "@/app/utils";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Lowercase, spaces → dashes, strip other chars. */
const slugify = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

export default function Restaurants() {
  const { restaurants, loading, error, reload } = useRestaurants();
  const { atLimit } = useLimits();
  const [editing, setEditing] = useState<Restaurant | "new" | null>(null);
  const [hoursFor, setHoursFor] = useState<Restaurant | null>(null);
  const brandLimitReached = atLimit("BRAND");

  return (
    <>
      <PageHeader
        title="Brands"
        actions={
          <Button onClick={() => setEditing("new")} disabled={brandLimitReached}>
            <Plus /> Add brand
          </Button>
        }
      >
        {brandLimitReached ? "Brand limit reached." : null}
      </PageHeader>
      <Card className="overflow-hidden p-0">
        <DataState loading={loading} error={error} empty={!restaurants.length} emptyMessage="No brands." onRetry={reload}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableSerialHead />
                <TableHead>Name</TableHead>
                <TableHead>Address</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {restaurants.map((r, i) => (
                <TableRow key={r.id}>
                  <TableSerialCell index={i} />
                  <TableCell className="font-medium">{r.name}</TableCell>
                  <TableCell>{r.address || "-"}</TableCell>
                  <TableCell>{r.contactPhone || "-"}</TableCell>
                  <TableCell>
                    <StatusBadge status={r.status ?? "ACTIVE"} />
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => setHoursFor(r)} aria-label="Hours">
                        <Clock />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setEditing(r)} aria-label="Edit">
                        <Pencil />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataState>
      </Card>
      <RestaurantDialog value={editing} onClose={() => setEditing(null)} onSaved={reload} />
      <HoursDialog restaurant={hoursFor} onClose={() => setHoursFor(null)} />
    </>
  );
}

function RestaurantDialog({
  value,
  onClose,
  onSaved,
}: {
  value: Restaurant | "new" | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const edit = value && value !== "new" ? value : null;
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [address, setAddress] = useState("");
  const [contactPhone, setPhone] = useState("");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!value) return;
    setName(edit?.name ?? "");
    setSlug(edit?.slug ?? (edit?.name ? slugify(edit.name) : ""));
    setAddress(edit?.address ?? "");
    setPhone(edit?.contactPhone ?? "");
    setActive((edit?.status ?? "ACTIVE") === "ACTIVE");
  }, [value, edit]);

  const onNameChange = (next: string) => {
    setName(next);
    setSlug(slugify(next));
  };

  const save = async () => {
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }
    const nextSlug = slugify(slug || name);
    if (!nextSlug) {
      toast.error("Slug is required");
      return;
    }
    setSaving(true);
    try {
      if (edit) {
        await apiPut(`/tenant/restaurants/${edit.id}`, {
          name: name.trim(),
          slug: nextSlug,
          address: address.trim(),
          contactPhone: contactPhone.trim() || null,
          status: active ? "ACTIVE" : "SUSPENDED",
        });
      } else {
        await apiPost("/tenant/restaurants", {
          name: name.trim(),
          slug: nextSlug,
          address: address.trim() || "",
          contactPhone: contactPhone.trim() || undefined,
        });
      }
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
          <DialogTitle>{edit ? "Edit brand" : "New brand"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Name">
            <Input value={name} onChange={(e) => onNameChange(e.target.value)} autoFocus />
          </Field>
          <Field label="Slug">
            <Input value={slug} readOnly className="bg-muted" />
          </Field>
          <Field label="Address">
            <Input value={address} onChange={(e) => setAddress(e.target.value)} />
          </Field>
          <Field label="Phone">
            <Input value={contactPhone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          {edit ? (
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={active} onCheckedChange={setActive} /> Active
            </label>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" onClick={save} disabled={saving}>
            {saving && <Loader2 className="animate-spin" />} Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const emptyWeek = (): RestaurantHour[] =>
  DAYS.map((_, weekday) => ({ weekday, opensAt: "09:00", closesAt: "22:00", isClosed: false }));

function HoursDialog({ restaurant, onClose }: { restaurant: Restaurant | null; onClose: () => void }) {
  const id = restaurant?.id ?? "";
  const { data, loading, error, reload } = useAsync(
    async () => unwrapList<RestaurantHour>(await apiGet(`/tenant/restaurants/${id}/hours`)),
    [id],
    Boolean(id),
  );
  const [hours, setHours] = useState<RestaurantHour[]>(emptyWeek());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    const week = emptyWeek();
    for (const h of data ?? []) {
      if (h.weekday >= 0 && h.weekday < 7) {
        week[h.weekday] = { ...h, opensAt: h.opensAt?.slice(0, 5) || "09:00", closesAt: h.closesAt?.slice(0, 5) || "22:00" };
      }
    }
    setHours(week);
  }, [id, data]);

  const update = (i: number, patch: Partial<RestaurantHour>) =>
    setHours((hs) => hs.map((h, idx) => (idx === i ? { ...h, ...patch } : h)));

  const save = async () => {
    setSaving(true);
    try {
      await apiPut(`/tenant/restaurants/${id}/hours`, {
        hours: hours.map(({ weekday, opensAt, closesAt, isClosed }) => ({ weekday, opensAt, closesAt, isClosed })),
      });
      toast.success("Hours saved");
      onClose();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!restaurant} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Hours · {restaurant?.name}</DialogTitle>
        </DialogHeader>
        <DataState loading={loading} error={error} empty={false} onRetry={reload}>
          <div className="space-y-2">
            {hours.map((h, i) => (
              <div key={h.weekday} className="flex items-center gap-2">
                <span className="w-24 text-sm">{DAYS[h.weekday]}</span>
                <Input
                  type="time"
                  className="w-28"
                  disabled={h.isClosed}
                  value={h.opensAt}
                  onChange={(e) => update(i, { opensAt: e.target.value })}
                />
                <Input
                  type="time"
                  className="w-28"
                  disabled={h.isClosed}
                  value={h.closesAt}
                  onChange={(e) => update(i, { closesAt: e.target.value })}
                />
                <label className="ml-auto flex items-center gap-2 text-sm">
                  <Switch checked={h.isClosed} onCheckedChange={(v) => update(i, { isClosed: v })} /> Closed
                </label>
              </div>
            ))}
          </div>
        </DataState>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving || loading}>
            {saving && <Loader2 className="animate-spin" />} Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
