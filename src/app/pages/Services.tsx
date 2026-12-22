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

export default function Services() {
  const { selectedId } = useRestaurants();
  const categories = useAsync(
    async () => unwrapList<Category>(await apiGet(`/tenant/services/categories${selectedId ? `?salonId=${selectedId}` : ""}`)),
    [selectedId],
  );
  const services = useAsync(
    async () => unwrapList<Service>(await apiGet(`/tenant/services${selectedId ? `?salonId=${selectedId}` : ""}`)),
    [selectedId],
  );
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [categoryName, setCategoryName] = useState("General");
  const [duration, setDuration] = useState("30");
  const [price, setPrice] = useState("");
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

  return (
    <>
      <PageHeader
        title="Services"
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus /> Add service
          </Button>
        }
      />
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
    </>
  );
}
