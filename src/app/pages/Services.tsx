import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableSerialCell, TableSerialHead } from "../components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { DataState, Field, PageHeader } from "../components/PageParts";
import { Switch } from "../components/ui/switch";
import { useRestaurants } from "../components/RestaurantContext";
import { apiDelete, apiGet, apiPatch, apiPost, errMsg, formatMoney, fromMinorUnits, hasPermission, toMinorUnits, unwrapList, useAsync } from "@/app/utils";

type Category = { id: string; name: string };
type Service = {
  id: string;
  name: string;
  durationMinutes: number;
  price: string;
  active: boolean;
  category?: Category;
};
type Deal = {
  id: string;
  name: string;
  price: string;
  durationMinutes?: number;
  items?: { quantity: number; service?: { id: string; name: string } }[];
};

export default function Services() {
  const { selectedId } = useRestaurants();
  const [tab, setTab] = useState<"services" | "deals">("services");
  const categories = useAsync(
    async () => unwrapList<Category>(await apiGet(`/tenant/services/categories${selectedId ? `?salonId=${selectedId}` : ""}`)),
    [selectedId],
  );
  const services = useAsync(
    async () => unwrapList<Service>(await apiGet(`/tenant/services${selectedId ? `?salonId=${selectedId}` : ""}`)),
    [selectedId],
  );
  const deals = useAsync(
    async () => unwrapList<Deal>(await apiGet(`/tenant/services/deals${selectedId ? `?salonId=${selectedId}` : ""}`)),
    [selectedId],
  );
  const [open, setOpen] = useState(false);
  const [dealOpen, setDealOpen] = useState(false);
  const [name, setName] = useState("");
  const [categoryName, setCategoryName] = useState("General");
  const [duration, setDuration] = useState("30");
  const [price, setPrice] = useState("");
  const [dealName, setDealName] = useState("");
  const [dealPrice, setDealPrice] = useState("");
  const [dealQty, setDealQty] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const canWrite = hasPermission("SERVICE_WRITE");
  const canToggle = hasPermission("SERVICE_TOGGLE");

  const save = async () => {
    if (!selectedId) return;
    setSaving(true);
    try {
      let category = (categories.data ?? []).find((c) => c.name.toLowerCase() === categoryName.trim().toLowerCase());
      if (!category) {
        category = await apiPost<Category>("/tenant/services/categories", {
          salonId: selectedId,
          name: categoryName.trim() || "General",
        });
      }
      if (editingService) {
        await apiPatch(`/tenant/services/${editingService.id}`, {
          name: name.trim(),
          durationMinutes: Number(duration) || 30,
          price: toMinorUnits(price),
        });
      } else {
        await apiPost("/tenant/services", {
          salonId: selectedId,
          categoryId: category.id,
          name: name.trim(),
          durationMinutes: Number(duration) || 30,
          price: toMinorUnits(price),
        });
      }
      toast.success("Service saved");
      setOpen(false);
      setEditingService(null);
      setName("");
      setPrice("");
      await Promise.all([categories.reload(), services.reload()]);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const removeService = async (row: Service) => {
    if (!window.confirm(`Delete ${row.name}?`)) return;
    try {
      await apiDelete(`/tenant/services/${row.id}`);
      toast.success("Service deleted");
      await Promise.all([services.reload(), deals.reload()]);
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const toggleService = async (row: Service, active: boolean) => {
    try {
      await apiPatch(`/tenant/services/${row.id}/active`, { active });
      toast.success(active ? "Service activated" : "Service deactivated");
      await services.reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const removeDeal = async (row: Deal) => {
    if (!window.confirm(`Delete ${row.name}?`)) return;
    try {
      await apiDelete(`/tenant/services/deals/${row.id}`);
      toast.success("Deal deleted");
      await deals.reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const saveDeal = async () => {
    if (!selectedId) return;
    const items = Object.entries(dealQty)
      .map(([serviceId, quantity]) => ({ serviceId, quantity: Number(quantity) || 0 }))
      .filter((item) => item.quantity > 0);
    if (!items.length) {
      toast.error("Add at least one service");
      return;
    }
    setSaving(true);
    try {
      if (editingDeal) {
        await apiPatch(`/tenant/services/deals/${editingDeal.id}`, {
          name: dealName.trim(),
          price: toMinorUnits(dealPrice),
          items,
        });
      } else {
        await apiPost("/tenant/services/deals", {
          salonId: selectedId,
          name: dealName.trim(),
          price: toMinorUnits(dealPrice),
          items,
        });
      }
      toast.success("Deal saved");
      setDealOpen(false);
      setEditingDeal(null);
      setDealName("");
      setDealPrice("");
      setDealQty({});
      await deals.reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Services"
        actions={
          !canWrite ? null : tab === "services" ? (
            <Button onClick={() => {
              setEditingService(null);
              setName("");
              setCategoryName("General");
              setDuration("30");
              setPrice("");
              setOpen(true);
            }}>
              <Plus /> Add service
            </Button>
          ) : (
            <Button onClick={() => {
              setEditingDeal(null);
              setDealName("");
              setDealPrice("");
              setDealQty({});
              setDealOpen(true);
            }}>
              <Plus /> Add deal
            </Button>
          )
        }
      />
      <div className="mb-4 flex gap-2">
        <Button variant={tab === "services" ? "default" : "outline"} onClick={() => setTab("services")}>
          Services
        </Button>
        <Button variant={tab === "deals" ? "default" : "outline"} onClick={() => setTab("deals")}>
          Deals
        </Button>
      </div>
      {tab === "services" ? (
        <Card className="overflow-hidden p-0">
          <DataState loading={services.loading} error={services.error} empty={!services.data?.length} emptyMessage="No services." onRetry={services.reload}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableSerialHead />
                  <TableHead>Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(services.data ?? []).map((row, i) => (
                  <TableRow key={row.id}>
                    <TableSerialCell index={i} />
                    <TableCell className="font-medium">{row.name}</TableCell>
                    <TableCell>{row.category?.name ?? "-"}</TableCell>
                    <TableCell>{row.durationMinutes} min</TableCell>
                    <TableCell className="text-right">{formatMoney(row.price)}</TableCell>
                    <TableCell>
                      <Switch
                        checked={row.active}
                        disabled={!canToggle}
                        onCheckedChange={(active) => void toggleService(row, active)}
                        aria-label={row.active ? "Deactivate service" : "Activate service"}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      {canWrite && (
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => {
                            setEditingService(row);
                            setName(row.name);
                            setCategoryName(row.category?.name ?? "General");
                            setDuration(String(row.durationMinutes));
                            setPrice(fromMinorUnits(row.price));
                            setOpen(true);
                          }}>
                            <Pencil />
                          </Button>
                          <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => void removeService(row)}>
                            <Trash2 />
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataState>
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <DataState loading={deals.loading} error={deals.error} empty={!deals.data?.length} emptyMessage="No deals." onRetry={deals.reload}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableSerialHead />
                  <TableHead>Name</TableHead>
                  <TableHead>Includes</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(deals.data ?? []).map((row, i) => (
                  <TableRow key={row.id}>
                    <TableSerialCell index={i} />
                    <TableCell className="font-medium">{row.name}</TableCell>
                    <TableCell>
                      {(row.items ?? [])
                        .map((item) => `${item.quantity}x ${item.service?.name ?? "Service"}`)
                        .join(", ") || "-"}
                    </TableCell>
                    <TableCell>{row.durationMinutes ?? 0} min</TableCell>
                    <TableCell className="text-right">{formatMoney(row.price)}</TableCell>
                    <TableCell className="text-right">
                      {canWrite && (
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => {
                            setEditingDeal(row);
                            setDealName(row.name);
                            setDealPrice(fromMinorUnits(row.price));
                            const next: Record<string, string> = {};
                            for (const item of row.items ?? []) {
                              if (item.service?.id) next[item.service.id] = String(item.quantity);
                            }
                            setDealQty(next);
                            setDealOpen(true);
                          }}>
                            <Pencil />
                          </Button>
                          <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => void removeDeal(row)}>
                            <Trash2 />
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataState>
        </Card>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingService ? "Edit service" : "Add service"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Field label="Name">
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Category">
              <Input value={categoryName} onChange={(e) => setCategoryName(e.target.value)} />
            </Field>
            <Field label="Duration (min)">
              <Input value={duration} onChange={(e) => setDuration(e.target.value)} />
            </Field>
            <Field label="Price">
              <Input value={price} onChange={(e) => setPrice(e.target.value)} />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={saving || !name.trim()} onClick={() => void save()}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={dealOpen} onOpenChange={setDealOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingDeal ? "Edit deal" : "Add deal"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Field label="Name">
              <Input value={dealName} onChange={(e) => setDealName(e.target.value)} />
            </Field>
            <Field label="Price">
              <Input value={dealPrice} onChange={(e) => setDealPrice(e.target.value)} />
            </Field>
            <div className="space-y-2">
              {(services.data ?? []).map((service) => (
                <div key={service.id} className="flex items-center justify-between gap-3">
                  <span className="text-sm">{service.name}</span>
                  <Input
                    className="w-20"
                    type="number"
                    min="0"
                    value={dealQty[service.id] ?? ""}
                    onChange={(e) => setDealQty((current) => ({ ...current, [service.id]: e.target.value }))}
                  />
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDealOpen(false)}>Cancel</Button>
            <Button disabled={saving || !dealName.trim()} onClick={() => void saveDeal()}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
