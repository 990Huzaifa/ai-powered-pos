import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableSerialCell, TableSerialHead } from "../components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { DataState, Field, PageHeader } from "../components/PageParts";
import { useRestaurants } from "../components/RestaurantContext";
import { apiGet, apiPost, errMsg, formatMoney, toMinorUnits, unwrapList, useAsync } from "@/app/utils";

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
  items?: { quantity: number; service?: { name: string } }[];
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
      await apiPost("/tenant/services", {
        salonId: selectedId,
        categoryId: category.id,
        name: name.trim(),
        durationMinutes: Number(duration) || 30,
        price: toMinorUnits(price),
      });
      toast.success("Service saved");
      setOpen(false);
      setName("");
      setPrice("");
      await Promise.all([categories.reload(), services.reload()]);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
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
      await apiPost("/tenant/services/deals", {
        salonId: selectedId,
        name: dealName.trim(),
        price: toMinorUnits(dealPrice),
        items,
      });
      toast.success("Deal saved");
      setDealOpen(false);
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
          tab === "services" ? (
            <Button onClick={() => setOpen(true)}>
              <Plus /> Add service
            </Button>
          ) : (
            <Button onClick={() => setDealOpen(true)}>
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
            <DialogTitle>Add service</DialogTitle>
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
            <DialogTitle>Add deal</DialogTitle>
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
