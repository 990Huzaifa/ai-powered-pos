import { useEffect, useMemo, useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { Switch } from "../components/ui/switch";
import { Badge } from "../components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableSerialCell, TableSerialHead } from "../components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { ConfirmDialog, DataState, EmptyState, Field, PageHeader } from "../components/PageParts";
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
  type Deal,
  type ItemVariant,
  type MenuCategory,
  hasFbrModule,
  type MenuItem,
  type Modifier,
  type ModifierGroup,
} from "@/app/utils";

export default function Menu() {
  const { selectedId, loading: rLoading } = useRestaurants();

  if (!rLoading && !selectedId) {
    return (
      <>
        <PageHeader title="Menu" />
        <Card>
          <EmptyState message="Add a brand first." />
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Menu" />
      <Tabs defaultValue="items">
        <TabsList>
          <TabsTrigger value="items">Items</TabsTrigger>
          <TabsTrigger value="deals">Deals</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="modifiers">Modifiers</TabsTrigger>
        </TabsList>
        <TabsContent value="items">
          <ItemsTab restaurantId={selectedId} />
        </TabsContent>
        <TabsContent value="deals">
          <DealsTab restaurantId={selectedId} />
        </TabsContent>
        <TabsContent value="categories">
          <CategoriesTab restaurantId={selectedId} />
        </TabsContent>
        <TabsContent value="modifiers">
          <ModifierGroupsTab restaurantId={selectedId} />
        </TabsContent>
      </Tabs>
    </>
  );
}

function SaveFooter({ saving, onCancel, onSave }: { saving: boolean; onCancel: () => void; onSave: () => void }) {
  return (
    <DialogFooter>
      <Button variant="outline" onClick={onCancel}>
        Cancel
      </Button>
      <Button onClick={onSave} disabled={saving}>
        {saving && <Loader2 className="animate-spin" />} Save
      </Button>
    </DialogFooter>
  );
}

function RowActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex justify-end gap-1">
      <Button variant="ghost" size="icon" onClick={onEdit} aria-label="Edit">
        <Pencil />
      </Button>
      <Button variant="ghost" size="icon" onClick={onDelete} aria-label="Delete">
        <Trash2 />
      </Button>
    </div>
  );
}

/* ---------- Categories ---------- */

function CategoriesTab({ restaurantId }: { restaurantId: string }) {
  const q = `?restaurantId=${encodeURIComponent(restaurantId)}`;
  const { data, loading, error, reload } = useAsync(
    async () => unwrapList<MenuCategory>(await apiGet(`/tenant/menu/categories${q}`)),
    [restaurantId],
    Boolean(restaurantId),
  );
  const [editing, setEditing] = useState<MenuCategory | "new" | null>(null);
  const [deleting, setDeleting] = useState<MenuCategory | null>(null);

  const remove = async () => {
    if (!deleting) return;
    try {
      await apiDelete(`/tenant/menu/categories/${deleting.id}`);
      toast.success("Category deleted");
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
    setDeleting(null);
  };

  return (
    <div className="mt-4 space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setEditing("new")}>
          <Plus /> Add category
        </Button>
      </div>
      <Card className="overflow-hidden p-0">
        <DataState loading={loading} error={error} empty={!data?.length} emptyMessage="No categories." onRetry={reload}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableSerialHead />
                <TableHead>Name</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.map((c, i) => (
                <TableRow key={c.id}>
                  <TableSerialCell index={i} />
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell>{c.sortOrder}</TableCell>
                  <TableCell>
                    <Badge variant={c.active ? "default" : "secondary"}>{c.active ? "Active" : "Hidden"}</Badge>
                  </TableCell>
                  <TableCell>
                    <RowActions onEdit={() => setEditing(c)} onDelete={() => setDeleting(c)} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataState>
      </Card>
      <CategoryDialog
        restaurantId={restaurantId}
        value={editing}
        onClose={() => setEditing(null)}
        onSaved={reload}
      />
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title={`Delete ${deleting?.name}?`} onConfirm={remove} />
    </div>
  );
}

function CategoryDialog({
  restaurantId,
  value,
  onClose,
  onSaved,
}: {
  restaurantId: string;
  value: MenuCategory | "new" | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const edit = value && value !== "new" ? value : null;

  useEffect(() => {
    if (!value) return;
    setName(edit?.name ?? "");
    setSortOrder(String(edit?.sortOrder ?? 0));
    setActive(edit?.active ?? true);
  }, [value, edit]);

  const save = async () => {
    setSaving(true);
    try {
      const body = { name: name.trim(), sortOrder: Number(sortOrder) || 0, active };
      if (edit) await apiPut(`/tenant/menu/categories/${edit.id}`, body);
      else await apiPost("/tenant/menu/categories", { ...body, restaurantId });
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
          <DialogTitle>{edit ? "Edit category" : "New category"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Name">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Sort order">
            <Input type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
          </Field>
          <div className="flex items-center gap-2">
            <Switch checked={active} onCheckedChange={setActive} />
            <span className="text-sm">Active</span>
          </div>
        </div>
        <SaveFooter saving={saving} onCancel={onClose} onSave={save} />
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Items ---------- */

function ItemsTab({ restaurantId }: { restaurantId: string }) {
  const q = `?restaurantId=${encodeURIComponent(restaurantId)}`;
  const items = useAsync(
    async () => unwrapList<MenuItem>(await apiGet(`/tenant/menu/items${q}`)),
    [restaurantId],
    Boolean(restaurantId),
  );
  const cats = useAsync(
    async () => unwrapList<MenuCategory>(await apiGet(`/tenant/menu/categories${q}`)),
    [restaurantId],
    Boolean(restaurantId),
  );
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState<MenuItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<MenuItem | null>(null);

  const rows = useMemo(
    () => (items.data ?? []).filter((i) => filter === "all" || (i.category?.id ?? i.categoryId) === filter),
    [items.data, filter],
  );
  const catName = (i: MenuItem) =>
    i.category?.name ?? cats.data?.find((c) => c.id === (i.category?.id ?? i.categoryId))?.name ?? "-";

  const remove = async () => {
    if (!deleting) return;
    try {
      await apiDelete(`/tenant/menu/items/${deleting.id}`);
      toast.success("Item deleted");
      items.reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
    setDeleting(null);
  };

  return (
    <div className="mt-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-52 bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {cats.data?.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={() => setEditing("new")}>
          <Plus /> Add item
        </Button>
      </div>
      <Card className="overflow-hidden p-0">
        <DataState loading={items.loading} error={items.error} empty={!rows.length} emptyMessage="No items." onRetry={items.reload}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableSerialHead />
                <TableHead>Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((item, i) => (
                <TableRow key={item.id}>
                  <TableSerialCell index={i} />
                  <TableCell className="font-medium">{item.name}</TableCell>
                  <TableCell>{catName(item)}</TableCell>
                  <TableCell className="text-muted-foreground">{item.sku || "-"}</TableCell>
                  <TableCell className="text-right">{formatMoney(item.basePrice, item.currency)}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Badge variant={item.active ? "default" : "secondary"}>{item.active ? "Active" : "Hidden"}</Badge>
                      {!item.available && <Badge variant="outline">Sold out</Badge>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <RowActions onEdit={() => setEditing(item)} onDelete={() => setDeleting(item)} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataState>
      </Card>
      <ItemDialog
        restaurantId={restaurantId}
        categories={cats.data ?? []}
        value={editing}
        onClose={() => setEditing(null)}
        onSaved={items.reload}
      />
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title={`Delete ${deleting?.name}?`} onConfirm={remove} />
    </div>
  );
}

function ItemDialog({
  restaurantId,
  categories,
  value,
  onClose,
  onSaved,
}: {
  restaurantId: string;
  categories: MenuCategory[];
  value: MenuItem | "new" | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const edit = value && value !== "new" ? value : null;
  const fbrOn = hasFbrModule();
  const [form, setForm] = useState({ name: "", sku: "", description: "", price: "", categoryId: "", active: true, available: true, hsCode: "", uom: "", saleType: "", taxRate: "", sroScheduleNo: "", sroItemSerialNo: "" });
  const [saving, setSaving] = useState(false);
  const detail = useAsync(() => apiGet<MenuItem>(`/tenant/menu/items/${edit!.id}`), [edit?.id], Boolean(edit));

  useEffect(() => {
    if (!value) return;
    setForm({
      name: edit?.name ?? "",
      sku: edit?.sku ?? "",
      description: edit?.description ?? "",
      price: fromMinorUnits(edit?.basePrice),
      categoryId: edit?.category?.id ?? edit?.categoryId ?? "",
      active: edit?.active ?? true,
      available: edit?.available ?? true,
      hsCode: edit?.hsCode ?? "",
      uom: edit?.uom ?? "",
      saleType: edit?.saleType ?? "",
      taxRate: edit?.taxRate ?? "",
      sroScheduleNo: edit?.sroScheduleNo ?? "",
      sroItemSerialNo: edit?.sroItemSerialNo ?? "",
    });
  }, [value, edit]);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!form.name.trim() || !form.categoryId) {
      toast.error("Name and category are required");
      return;
    }
    setSaving(true);
    try {
      const body = {
        name: form.name.trim(),
        sku: form.sku.trim() || undefined,
        description: form.description.trim() || undefined,
        basePrice: toMinorUnits(form.price),
        categoryId: form.categoryId,
        active: form.active,
        available: form.available,
        hsCode: form.hsCode.trim() || undefined,
        uom: form.uom.trim() || undefined,
        saleType: form.saleType.trim() || undefined,
        taxRate: form.taxRate.trim() || undefined,
        sroScheduleNo: form.sroScheduleNo.trim() || undefined,
        sroItemSerialNo: form.sroItemSerialNo.trim() || undefined,
      };
      if (edit) await apiPut(`/tenant/menu/items/${edit.id}`, body);
      else await apiPost("/tenant/menu/items", { ...body, restaurantId });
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
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{edit ? "Edit item" : "New item"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Name">
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label="Category">
            <Select value={form.categoryId || undefined} onValueChange={(v) => set("categoryId", v)}>
              <SelectTrigger>
                <SelectValue placeholder="Select" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Price (PKR)">
              <Input type="number" min="0" step="0.01" value={form.price} onChange={(e) => set("price", e.target.value)} />
            </Field>
            <Field label="SKU">
              <Input value={form.sku} onChange={(e) => set("sku", e.target.value)} />
            </Field>
          </div>
          <Field label="Description">
            <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} />
          </Field>
          {fbrOn ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label="HS code">
                <Input value={form.hsCode} onChange={(e) => set("hsCode", e.target.value)} />
              </Field>
              <Field label="UoM">
                <Input value={form.uom} onChange={(e) => set("uom", e.target.value)} />
              </Field>
              <Field label="Sale type">
                <Input value={form.saleType} onChange={(e) => set("saleType", e.target.value)} />
              </Field>
              <Field label="Tax rate">
                <Input value={form.taxRate} onChange={(e) => set("taxRate", e.target.value)} />
              </Field>
              <Field label="SRO schedule">
                <Input value={form.sroScheduleNo} onChange={(e) => set("sroScheduleNo", e.target.value)} />
              </Field>
              <Field label="SRO serial">
                <Input value={form.sroItemSerialNo} onChange={(e) => set("sroItemSerialNo", e.target.value)} />
              </Field>
            </div>
          ) : null}
          <div className="flex gap-6">
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={form.active} onCheckedChange={(v) => set("active", v)} /> Active
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={form.available} onCheckedChange={(v) => set("available", v)} /> Available
            </label>
          </div>
          {edit && <VariantsEditor itemId={edit.id} initial={detail.data?.variants} loading={detail.loading} reload={detail.reload} />}
        </div>
        <SaveFooter saving={saving} onCancel={onClose} onSave={save} />
      </DialogContent>
    </Dialog>
  );
}

function VariantsEditor({
  itemId,
  initial,
  loading,
  reload,
}: {
  itemId: string;
  initial?: ItemVariant[];
  loading: boolean;
  reload: () => void;
}) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");

  const add = async () => {
    if (!name.trim()) return;
    try {
      await apiPost(`/tenant/menu/items/${itemId}/variants`, { name: name.trim(), price: toMinorUnits(price), available: true });
      setName("");
      setPrice("");
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const remove = async (id: string) => {
    try {
      await apiDelete(`/tenant/menu/variants/${id}`);
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <div className="space-y-2 border-t pt-4">
      <p className="text-sm font-medium">Variants</p>
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : initial?.length ? (
        <ul className="space-y-1">
          {initial.map((v) => (
            <li key={v.id} className="flex items-center justify-between text-sm">
              <span>
                {v.name} · {formatMoney(v.price)}
              </span>
              <Button variant="ghost" size="icon" onClick={() => remove(v.id)} aria-label="Delete variant">
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No variants.</p>
      )}
      <div className="flex gap-2">
        <Input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <Input className="w-28" type="number" step="0.01" placeholder="Price" value={price} onChange={(e) => setPrice(e.target.value)} />
        <Button variant="outline" onClick={add}>
          Add
        </Button>
      </div>
    </div>
  );
}

/* ---------- Modifier groups ---------- */

function ModifierGroupsTab({ restaurantId }: { restaurantId: string }) {
  const q = `?restaurantId=${encodeURIComponent(restaurantId)}`;
  const { data, loading, error, reload } = useAsync(
    async () => unwrapList<ModifierGroup>(await apiGet(`/tenant/menu/modifier-groups${q}`)),
    [restaurantId],
    Boolean(restaurantId),
  );
  const [editing, setEditing] = useState<ModifierGroup | "new" | null>(null);
  const [deleting, setDeleting] = useState<ModifierGroup | null>(null);

  const remove = async () => {
    if (!deleting) return;
    try {
      await apiPut(`/tenant/menu/modifier-groups/${deleting.id}`, { active: false });
      toast.success("Group deactivated");
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
    setDeleting(null);
  };

  return (
    <div className="mt-4 space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setEditing("new")}>
          <Plus /> Add group
        </Button>
      </div>
      <Card className="overflow-hidden p-0">
        <DataState loading={loading} error={error} empty={!data?.length} emptyMessage="No modifier groups." onRetry={reload}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableSerialHead />
                <TableHead>Name</TableHead>
                <TableHead>Select</TableHead>
                <TableHead>Modifiers</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.map((g, i) => (
                <TableRow key={g.id}>
                  <TableSerialCell index={i} />
                  <TableCell className="font-medium">{g.name}</TableCell>
                  <TableCell>
                    {g.minSelect}–{g.maxSelect}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{g.modifiers?.length ?? 0}</TableCell>
                  <TableCell>
                    <Badge variant={g.active ? "default" : "secondary"}>{g.active ? "Active" : "Hidden"}</Badge>
                  </TableCell>
                  <TableCell>
                    <RowActions onEdit={() => setEditing(g)} onDelete={() => setDeleting(g)} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataState>
      </Card>
      <GroupDialog restaurantId={restaurantId} value={editing} onClose={() => setEditing(null)} onSaved={reload} />
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title={`Delete ${deleting?.name}?`} onConfirm={remove} />
    </div>
  );
}

function GroupDialog({
  restaurantId,
  value,
  onClose,
  onSaved,
}: {
  restaurantId: string;
  value: ModifierGroup | "new" | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const edit = value && value !== "new" ? value : null;
  const [name, setName] = useState("");
  const [minSelect, setMin] = useState("0");
  const [maxSelect, setMax] = useState("1");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mods, setMods] = useState<Modifier[]>([]);
  const [modName, setModName] = useState("");
  const [modPrice, setModPrice] = useState("");

  useEffect(() => {
    if (!value) return;
    setName(edit?.name ?? "");
    setMin(String(edit?.minSelect ?? 0));
    setMax(String(edit?.maxSelect ?? 1));
    setActive(edit?.active ?? true);
    setMods(edit?.modifiers ?? []);
  }, [value, edit]);

  const save = async () => {
    setSaving(true);
    try {
      const body = { name: name.trim(), minSelect: Number(minSelect) || 0, maxSelect: Number(maxSelect) || 1, active };
      if (edit) await apiPut(`/tenant/menu/modifier-groups/${edit.id}`, body);
      else await apiPost("/tenant/menu/modifier-groups", { ...body, restaurantId });
      toast.success("Saved");
      onClose();
      onSaved();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const addModifier = async () => {
    if (!edit || !modName.trim()) return;
    try {
      const created = await apiPost<Modifier>(`/tenant/menu/modifier-groups/${edit.id}/modifiers`, {
        name: modName.trim(),
        extraPrice: toMinorUnits(modPrice),
        available: true,
      });
      setMods((m) => [...m, created && created.id ? created : { id: crypto.randomUUID(), name: modName.trim(), extraPrice: toMinorUnits(modPrice), available: true }]);
      setModName("");
      setModPrice("");
      onSaved();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const removeModifier = async (id: string) => {
    if (!edit) return;
    try {
      await apiPut(`/tenant/menu/modifiers/${id}`, { available: false });
      setMods((m) => m.filter((x) => x.id !== id));
      onSaved();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <Dialog open={!!value} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{edit ? "Edit group" : "New group"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Name">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Min select">
              <Input type="number" min="0" value={minSelect} onChange={(e) => setMin(e.target.value)} />
            </Field>
            <Field label="Max select">
              <Input type="number" min="1" value={maxSelect} onChange={(e) => setMax(e.target.value)} />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={active} onCheckedChange={setActive} /> Active
          </label>
          {edit && (
            <div className="space-y-2 border-t pt-4">
              <p className="text-sm font-medium">Modifiers</p>
              {mods.length ? (
                <ul className="space-y-1">
                  {mods.map((m) => (
                    <li key={m.id} className="flex items-center justify-between text-sm">
                      <span>
                        {m.name} · +{formatMoney(m.extraPrice)}
                      </span>
                      <Button variant="ghost" size="icon" onClick={() => removeModifier(m.id)} aria-label="Delete modifier">
                        <Trash2 />
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No modifiers.</p>
              )}
              <div className="flex gap-2">
                <Input placeholder="Name" value={modName} onChange={(e) => setModName(e.target.value)} />
                <Input className="w-28" type="number" step="0.01" placeholder="Extra" value={modPrice} onChange={(e) => setModPrice(e.target.value)} />
                <Button variant="outline" onClick={addModifier}>
                  Add
                </Button>
              </div>
            </div>
          )}
        </div>
        <SaveFooter saving={saving} onCancel={onClose} onSave={save} />
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Deals ---------- */

type DealLineDraft = {
  key: string;
  menuItemId: string;
  variantId: string;
  quantity: number;
};

function toLocalInput(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromLocalInput(value: string) {
  if (!value.trim()) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function DealsTab({ restaurantId }: { restaurantId: string }) {
  const q = `?restaurantId=${encodeURIComponent(restaurantId)}`;
  const { data, loading, error, reload } = useAsync(
    async () => unwrapList<Deal>(await apiGet(`/tenant/menu/deals${q}`)),
    [restaurantId],
    Boolean(restaurantId),
  );
  const [editing, setEditing] = useState<Deal | "new" | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);

  const remove = async () => {
    if (!deleting) return;
    try {
      await apiDelete(`/tenant/menu/deals/${deleting.id}`);
      toast.success("Deal deactivated");
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
    setDeleting(null);
  };

  return (
    <div className="mt-4 space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setEditing("new")}>
          <Plus /> Add deal
        </Button>
      </div>
      <Card className="overflow-hidden p-0">
        <DataState loading={loading} error={error} empty={!data?.length} emptyMessage="No deals." onRetry={reload}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableSerialHead />
                <TableHead>Name</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Savings</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data ?? []).map((deal, i) => (
                <TableRow key={deal.id}>
                  <TableSerialCell index={i} />
                  <TableCell>
                    <div className="font-medium">{deal.name}</div>
                    {deal.description ? (
                      <div className="text-xs text-muted-foreground line-clamp-1">{deal.description}</div>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {(deal.items ?? [])
                      .map((item) => `${item.quantity}× ${item.name}${item.variantName ? ` (${item.variantName})` : ""}`)
                      .join(", ") || "-"}
                  </TableCell>
                  <TableCell>{formatMoney(deal.price, deal.currency)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {deal.savings && Number(deal.savings) > 0 ? formatMoney(deal.savings, deal.currency) : "-"}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {deal.active ? <Badge variant="secondary">Active</Badge> : <Badge variant="outline">Off</Badge>}
                      {!deal.available ? <Badge variant="outline">Unavailable</Badge> : null}
                    </div>
                  </TableCell>
                  <TableCell>
                    <RowActions onEdit={() => setEditing(deal)} onDelete={() => setDeleting(deal)} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataState>
      </Card>
      <DealDialog
        value={editing}
        restaurantId={restaurantId}
        onClose={() => setEditing(null)}
        onSaved={reload}
      />
      <ConfirmDialog
        open={!!deleting}
        title="Deactivate deal?"
        confirmLabel="Deactivate"
        onConfirm={remove}
        onOpenChange={(open) => !open && setDeleting(null)}
      />
    </div>
  );
}

function DealDialog({
  value,
  restaurantId,
  onClose,
  onSaved,
}: {
  value: Deal | "new" | null;
  restaurantId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const edit = value && value !== "new" ? value : null;
  const menuItems = useAsync(
    async () =>
      unwrapList<MenuItem>(
        await apiGet(`/tenant/menu/items?restaurantId=${encodeURIComponent(restaurantId)}`),
      ).filter((item) => item.active),
    [restaurantId],
    Boolean(value),
  );
  const detail = useAsync(
    () => apiGet<Deal>(`/tenant/menu/deals/${edit!.id}`),
    [edit?.id],
    Boolean(edit),
  );

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [active, setActive] = useState(true);
  const [available, setAvailable] = useState(true);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [lines, setLines] = useState<DealLineDraft[]>([
    { key: crypto.randomUUID(), menuItemId: "", variantId: "", quantity: 1 },
  ]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!value) return;
    const src = detail.data && edit && detail.data.id === edit.id ? detail.data : edit;
    setName(src?.name ?? "");
    setDescription(src?.description ?? "");
    setPrice(src?.price != null ? fromMinorUnits(src.price) : "");
    setActive(src?.active ?? true);
    setAvailable(src?.available ?? true);
    setStartsAt(toLocalInput(src?.startsAt));
    setEndsAt(toLocalInput(src?.endsAt));
    setLines(
      src?.items?.length
        ? src.items.map((item) => ({
            key: crypto.randomUUID(),
            menuItemId: item.menuItemId,
            variantId: item.variantId ?? "",
            quantity: item.quantity || 1,
          }))
        : [{ key: crypto.randomUUID(), menuItemId: "", variantId: "", quantity: 1 }],
    );
  }, [value, edit, detail.data]);

  const itemById = useMemo(() => {
    const map = new Map<string, MenuItem>();
    for (const item of menuItems.data ?? []) map.set(item.id, item);
    return map;
  }, [menuItems.data]);

  const listPrice = useMemo(() => {
    return lines.reduce((sum, line) => {
      const item = itemById.get(line.menuItemId);
      if (!item) return sum;
      const variant = item.variants?.find((v) => v.id === line.variantId);
      const unit = Number(variant?.price ?? item.basePrice);
      return sum + unit * Number(line.quantity || 0);
    }, 0);
  }, [lines, itemById]);

  const updateLine = (key: string, patch: Partial<DealLineDraft>) => {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  };

  const save = async () => {
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }
    if (!(Number(price) >= 0)) {
      toast.error("Deal price is required");
      return;
    }
    const items = lines
      .filter((line) => line.menuItemId)
      .map((line, index) => ({
        menuItemId: line.menuItemId,
        variantId: line.variantId || undefined,
        quantity: Math.max(1, Number(line.quantity) || 1),
        sortOrder: index,
      }));
    if (!items.length) {
      toast.error("Add at least one menu item");
      return;
    }
    setSaving(true);
    try {
      const body = {
        name: name.trim(),
        description: description.trim() || undefined,
        price: toMinorUnits(price),
        currency: "PKR",
        active,
        available,
        startsAt: fromLocalInput(startsAt),
        endsAt: fromLocalInput(endsAt),
        items,
      };
      if (edit) await apiPut(`/tenant/menu/deals/${edit.id}`, body);
      else await apiPost("/tenant/menu/deals", { ...body, restaurantId });
      toast.success("Deal saved");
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
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{edit ? "Edit deal" : "New deal"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Name">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Description">
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Deal price">
              <Input type="number" step="0.01" min="0" value={price} onChange={(e) => setPrice(e.target.value)} />
            </Field>
            <div className="rounded-xl border bg-muted/40 px-3 py-2 text-sm">
              <p className="text-muted-foreground">List price</p>
              <p className="font-semibold">{formatMoney(listPrice)}</p>
              {Number(price) >= 0 && listPrice > Number(toMinorUnits(price || "0")) ? (
                <p className="text-xs text-muted-foreground">
                  Savings {formatMoney(listPrice - Number(toMinorUnits(price || "0")))}
                </p>
              ) : null}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starts">
              <Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
            </Field>
            <Field label="Ends">
              <Input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={active} onCheckedChange={setActive} /> Active
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={available} onCheckedChange={setAvailable} /> Available
            </label>
          </div>

          <div className="space-y-3 border-t pt-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Included items</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setLines((current) => [
                    ...current,
                    { key: crypto.randomUUID(), menuItemId: "", variantId: "", quantity: 1 },
                  ])
                }
              >
                <Plus /> Add item
              </Button>
            </div>
            {menuItems.loading ? <p className="text-sm text-muted-foreground">Loading menu...</p> : null}
            <div className="space-y-3">
              {lines.map((line) => {
                const item = itemById.get(line.menuItemId);
                const variants = (item?.variants ?? []).filter((v) => v.available !== false);
                return (
                  <div key={line.key} className="grid gap-2 rounded-xl border p-3 sm:grid-cols-[1fr_1fr_88px_36px]">
                    <Select
                      value={line.menuItemId || undefined}
                      onValueChange={(menuItemId) => updateLine(line.key, { menuItemId, variantId: "" })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Menu item" />
                      </SelectTrigger>
                      <SelectContent>
                        {(menuItems.data ?? []).map((menuItem) => (
                          <SelectItem key={menuItem.id} value={menuItem.id}>
                            {menuItem.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select
                      value={line.variantId || "__base__"}
                      onValueChange={(variantId) =>
                        updateLine(line.key, { variantId: variantId === "__base__" ? "" : variantId })
                      }
                      disabled={!line.menuItemId}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Variant" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__base__">Regular</SelectItem>
                        {variants.map((variant) => (
                          <SelectItem key={variant.id} value={variant.id}>
                            {variant.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      type="number"
                      min={1}
                      max={99}
                      value={line.quantity}
                      onChange={(e) => updateLine(line.key, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={lines.length <= 1}
                      onClick={() => setLines((current) => current.filter((row) => row.key !== line.key))}
                      aria-label="Remove item"
                    >
                      <Trash2 />
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <SaveFooter saving={saving} onCancel={onClose} onSave={save} />
      </DialogContent>
    </Dialog>
  );
}
