import { useMemo, useState } from "react";
import { Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useRestaurants } from "../components/RestaurantContext";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Badge } from "../components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableSerialCell, TableSerialHead } from "../components/ui/table";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "../components/ui/sheet";
import { ConfirmDialog, DataState, PageHeader } from "../components/PageParts";
import { StatusBadge } from "../components/StatusBadge";
import {
  apiDelete,
  apiGet,
  errMsg,
  formatDate,
  formatMoney,
  unwrapList,
  useAsync,
  type Customer,
  isSalonTenant,
} from "@/app/utils";

const sourceLabel: Record<string, string> = {
  WALK_IN: "Walk-in",
  WHATSAPP: "WhatsApp",
  POS: "POS",
};

export default function Customers() {
  const salon = isSalonTenant();
  const { selectedId } = useRestaurants();
  const path = selectedId
    ? `/tenant/customers?restaurantId=${encodeURIComponent(selectedId)}`
    : "/tenant/customers";
  const { data, loading, error, reload } = useAsync(
    async () => unwrapList<Customer>(await apiGet(path)),
    [path],
  );
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState("");

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data ?? []).filter(
      (c) =>
        !q ||
        c.displayName?.toLowerCase().includes(q) ||
        c.phone?.includes(q) ||
        c.waId?.includes(q) ||
        c.source?.toLowerCase().includes(q),
    );
  }, [data, search]);

  return (
    <>
      <PageHeader title="Customers">
        {salon ? "Walk-in is created per salon." : "Walk-in is created per brand. WhatsApp contacts auto-register on first message."}
      </PageHeader>
      <div className="relative mb-4 w-64">
        <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
        <Input
          className="bg-card pl-8"
          placeholder="Search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <Card className="overflow-hidden p-0">
        <DataState loading={loading} error={error} empty={!rows.length} emptyMessage="No customers." onRetry={reload}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableSerialHead />
                <TableHead>Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>{salon ? "Salon" : "Brand"}</TableHead>
                <TableHead>Last seen</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((c, i) => (
                <TableRow key={c.id} className="cursor-pointer" onClick={() => setOpenId(c.id)}>
                  <TableSerialCell index={i} />
                  <TableCell className="font-medium">{c.displayName || "-"}</TableCell>
                  <TableCell>
                    {c.phone && !c.phone.includes("@")
                      ? c.phone
                      : c.waId && !c.waId.includes("@") && !c.waId.startsWith("pos:") && c.waId !== "walkin"
                        ? c.waId
                        : "-"}
                  </TableCell>
                  <TableCell>
                    <SourceBadge source={c.source} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">{c.restaurant?.name || (c as { salon?: { name?: string } }).salon?.name || "-"}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(c.lastSeenAt)}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(c.createdAt)}</TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    {c.waId !== "walkin" && c.phone !== "walkin" ? (
                      <CustomerDeleteButton
                        customer={c}
                        onDeleted={reload}
                      />
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataState>
      </Card>
      <CustomerSheet
        id={openId}
        onClose={() => setOpenId("")}
        onDeleted={() => {
          setOpenId("");
          void reload();
        }}
      />
    </>
  );
}

function SourceBadge({ source }: { source?: string }) {
  const label = sourceLabel[source ?? ""] ?? source ?? "Unknown";
  return <Badge variant="secondary">{label}</Badge>;
}

function CustomerDeleteButton({
  customer,
  onDeleted,
}: {
  customer: Customer;
  onDeleted: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      await apiDelete(`/tenant/customers/${customer.id}`);
      toast.success("Customer deleted");
      setOpen(false);
      onDeleted();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Delete customer"
        onClick={() => setOpen(true)}
      >
        <Trash2 />
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Delete ${customer.displayName || "customer"}?`}
        confirmLabel={busy ? "Deleting…" : "Delete"}
        onConfirm={() => {
          if (!busy) void remove();
        }}
      />
    </>
  );
}

function CustomerSheet({
  id,
  onClose,
  onDeleted,
}: {
  id: string;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { data, loading, error, reload } = useAsync(
    () => apiGet<Customer>(`/tenant/customers/${id}`),
    [id],
    Boolean(id),
  );
  const orders = data?.recentOrders ?? data?.orders ?? [];
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const canDelete = data && data.waId !== "walkin";

  const remove = async () => {
    if (!data) return;
    setBusy(true);
    try {
      await apiDelete(`/tenant/customers/${data.id}`);
      toast.success("Customer deleted");
      setDeleteOpen(false);
      onDeleted();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={!!id} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{data?.displayName || "Customer"}</SheetTitle>
        </SheetHeader>
        <div className="px-4 pb-4">
          <DataState loading={loading} error={error} empty={!data} emptyMessage="Not found." onRetry={reload}>
            {data && (
              <div className="space-y-5 text-sm">
                <dl className="space-y-2">
                  <Row
                    label="Phone"
                    value={
                      data.phone && !data.phone.includes("@")
                        ? data.phone
                        : data.waId && !data.waId.includes("@")
                          ? data.waId
                          : "-"
                    }
                  />
                  <Row label="Source" value={sourceLabel[data.source ?? ""] ?? data.source} />
                  <Row label="Brand" value={data.restaurant?.name} />
                  <Row label="Last seen" value={formatDate(data.lastSeenAt)} />
                  <Row label="Joined" value={formatDate(data.createdAt)} />
                </dl>
                {!!data.addresses?.length && (
                  <div>
                    <p className="mb-2 font-medium">Addresses</p>
                    <ul className="space-y-1 text-muted-foreground">
                      {data.addresses.map((a) => (
                        <li key={a.id}>{[a.label, a.line1 ?? a.address, a.city].filter(Boolean).join(", ")}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {!!orders.length && (
                  <div>
                    <p className="mb-2 font-medium">Orders</p>
                    <ul className="divide-y">
                      {orders.map((o) => (
                        <li key={o.id} className="flex items-center justify-between gap-2 py-2">
                          <span>#{o.orderNumber}</span>
                          <StatusBadge status={o.status} />
                          <span>{formatMoney(o.total, o.currency)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {canDelete ? (
                  <Button
                    variant="outline"
                    className="w-full"
                    disabled={busy}
                    onClick={() => setDeleteOpen(true)}
                  >
                    <Trash2 /> Delete customer
                  </Button>
                ) : null}
              </div>
            )}
          </DataState>
        </div>
        <ConfirmDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          title={`Delete ${data?.displayName || "customer"}?`}
          confirmLabel={busy ? "Deleting…" : "Delete"}
          onConfirm={() => {
            if (!busy) void remove();
          }}
        />
      </SheetContent>
    </Sheet>
  );
}

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value || "-"}</dd>
    </div>
  );
}
