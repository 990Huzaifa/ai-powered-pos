import { useMemo, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableSerialCell, TableSerialHead } from "../components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { DataState, Field, PageHeader } from "../components/PageParts";
import { StatusBadge } from "../components/StatusBadge";
import { useRestaurants } from "../components/RestaurantContext";
import { apiDelete, apiGet, apiPatch, errMsg, formatDate, formatMoney, hasPermission, unwrapList, useAsync } from "@/app/utils";

type Service = { id: string; name: string; active: boolean };
type Deal = { id: string; name: string; active: boolean; available: boolean };
type AppointmentItem = {
  name: string;
  quantity?: number;
  service?: { id: string } | null;
  deal?: { id: string } | null;
};
type Appointment = {
  id: string;
  appointmentNumber: string;
  status: string;
  startsAt: string;
  endsAt?: string;
  total: string;
  notes?: string | null;
  customer?: { displayName?: string };
  items?: AppointmentItem[];
  payment?: { id: string; status: string; method?: string } | null;
};

const HOURS = Array.from({ length: 13 }, (_, i) => i + 8);
const STATUSES = ["BOOKED", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"];

const pad = (value: number) => String(value).padStart(2, "0");
const toDateInput = (value: Date) => `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
const toTimeInput = (value: Date) => `${pad(value.getHours())}:${pad(value.getMinutes())}`;
const startOfWeek = (value: Date) => {
  const date = new Date(value);
  const day = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - day);
  date.setHours(0, 0, 0, 0);
  return date;
};
const addDays = (value: Date, days: number) => {
  const date = new Date(value);
  date.setDate(date.getDate() + days);
  return date;
};
const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const itemLabel = (items?: AppointmentItem[]) =>
  (items ?? [])
    .map((item) => (item.quantity && item.quantity > 1 ? `${item.name} x${item.quantity}` : item.name))
    .join(", ") || "-";

export default function Appointments() {
  const { selectedId } = useRestaurants();
  const { data, loading, error, reload } = useAsync(
    async () => unwrapList<Appointment>(await apiGet(`/tenant/appointments${selectedId ? `?salonId=${selectedId}` : ""}`)),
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
  const [view, setView] = useState<"calendar" | "list">("calendar");
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [status, setStatus] = useState("BOOKED");
  const [notes, setNotes] = useState("");
  const [qty, setQty] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [paying, setPaying] = useState<Appointment | null>(null);
  const [payMethod, setPayMethod] = useState<"CASH" | "ONLINE">("CASH");
  const canPay = hasPermission("PAYMENT_MANAGE");

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);
  const activeServices = (services.data ?? []).filter((row) => row.active);
  const activeDeals = (deals.data ?? []).filter((row) => row.active && row.available);

  const openEdit = (row: Appointment) => {
    const start = new Date(row.startsAt);
    setEditing(row);
    setDate(toDateInput(start));
    setTime(toTimeInput(start));
    setStatus(row.status);
    setNotes(row.notes ?? "");
    const next: Record<string, string> = {};
    for (const item of row.items ?? []) {
      if (item.service?.id) next[`service:${item.service.id}`] = String(item.quantity || 1);
      if (item.deal?.id) next[`deal:${item.deal.id}`] = String(item.quantity || 1);
    }
    setQty(next);
  };

  const save = async () => {
    if (!editing) return;
    const items = Object.entries(qty)
      .map(([key, quantity]) => {
        const [kind, id] = key.split(":");
        return kind === "deal"
          ? { dealId: id, quantity: Number(quantity) || 0 }
          : { serviceId: id, quantity: Number(quantity) || 0 };
      })
      .filter((item) => item.quantity > 0);
    if (!items.length) {
      toast.error("Add at least one service");
      return;
    }
    setSaving(true);
    try {
      await apiPatch(`/tenant/appointments/${editing.id}`, {
        status,
        notes,
        startsAt: new Date(`${date}T${time}`).toISOString(),
        items,
      });
      toast.success("Appointment updated");
      setEditing(null);
      await reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (row: Appointment) => {
    if (!window.confirm(`Delete appointment #${row.appointmentNumber}?`)) return;
    try {
      await apiDelete(`/tenant/appointments/${row.id}`);
      toast.success("Appointment deleted");
      setEditing(null);
      await reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const collect = async () => {
    if (!paying?.payment?.id) return;
    setSaving(true);
    try {
      await apiPatch(`/tenant/payments/${paying.payment.id}`, { status: "PAID", method: payMethod });
      toast.success("Payment recorded");
      setPaying(null);
      await reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const setStatusQuick = async (id: string, next: string) => {
    try {
      await apiPatch(`/tenant/appointments/${id}`, { status: next });
      toast.success("Appointment updated");
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <>
      <PageHeader
        title="Appointments"
        actions={
          <div className="flex gap-2">
            <Button variant={view === "calendar" ? "default" : "outline"} onClick={() => setView("calendar")}>
              Calendar
            </Button>
            <Button variant={view === "list" ? "default" : "outline"} onClick={() => setView("list")}>
              List
            </Button>
          </div>
        }
      />
      {view === "calendar" ? (
        <Card className="overflow-hidden p-4">
          <div className="mb-4 flex items-center justify-between gap-2">
            <Button variant="outline" onClick={() => setWeekStart(addDays(weekStart, -7))}>
              Prev
            </Button>
            <div className="text-sm font-medium">
              {days[0].toLocaleDateString(undefined, { month: "short", day: "numeric" })} –{" "}
              {days[6].toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setWeekStart(startOfWeek(new Date()))}>
                Today
              </Button>
              <Button variant="outline" onClick={() => setWeekStart(addDays(weekStart, 7))}>
                Next
              </Button>
            </div>
          </div>
          <DataState loading={loading} error={error} empty={false} onRetry={reload}>
            <div className="overflow-x-auto">
              <div className="grid min-w-[860px] grid-cols-[64px_repeat(7,minmax(0,1fr))]">
                <div />
                {days.map((day) => (
                  <div key={day.toISOString()} className="border-b px-2 py-2 text-center text-sm font-medium">
                    {day.toLocaleDateString(undefined, { weekday: "short", day: "numeric" })}
                  </div>
                ))}
                {HOURS.map((hour) => (
                  <div key={hour} className="contents">
                    <div className="border-t px-1 py-3 text-xs text-muted-foreground">{`${pad(hour)}:00`}</div>
                    {days.map((day) => {
                      const slot = (data ?? []).filter((row) => {
                        const start = new Date(row.startsAt);
                        return sameDay(start, day) && start.getHours() === hour;
                      });
                      return (
                        <div key={`${day.toISOString()}-${hour}`} className="min-h-16 border-l border-t p-1">
                          {slot.map((row) => (
                            <button
                              key={row.id}
                              type="button"
                              onClick={() => openEdit(row)}
                              className="mb-1 w-full rounded-lg bg-slate-900 px-2 py-1 text-left text-[11px] text-white"
                            >
                              <div className="font-medium">
                                {new Date(row.startsAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                              </div>
                              <div className="truncate">{row.customer?.displayName ?? "Walk-in"}</div>
                              <div className="truncate opacity-80">{itemLabel(row.items)}</div>
                            </button>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </DataState>
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <DataState loading={loading} error={error} empty={!data?.length} emptyMessage="No appointments." onRetry={reload}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableSerialHead />
                  <TableHead>No.</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Services</TableHead>
                  <TableHead>When</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data ?? []).map((row, i) => (
                  <TableRow key={row.id}>
                    <TableSerialCell index={i} />
                    <TableCell className="font-medium">#{row.appointmentNumber}</TableCell>
                    <TableCell>{row.customer?.displayName ?? "-"}</TableCell>
                    <TableCell>{itemLabel(row.items)}</TableCell>
                    <TableCell>{formatDate(row.startsAt)}</TableCell>
                    <TableCell><StatusBadge status={row.status} /></TableCell>
                    <TableCell>
                      <StatusBadge status={row.payment?.status ?? "UNPAID"} />
                    </TableCell>
                    <TableCell className="text-right">{formatMoney(row.total)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        {canPay && row.payment?.id && row.payment.status !== "PAID" && row.payment.status !== "REFUNDED" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setPayMethod(row.payment?.method === "ONLINE" ? "ONLINE" : "CASH");
                              setPaying(row);
                            }}
                          >
                            Collect
                          </Button>
                        )}
                        {row.status !== "COMPLETED" && row.status !== "CANCELLED" && (
                          <Button size="sm" variant="outline" onClick={() => void setStatusQuick(row.id, "COMPLETED")}>
                            Complete
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => openEdit(row)}>
                          <Pencil />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => void remove(row)}>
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
      )}
      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit appointment {editing ? `#${editing.appointmentNumber}` : ""}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date">
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
              <Field label="Time">
                <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
              </Field>
            </div>
            <Field label="Status">
              <select
                className="h-9 w-full rounded-md border bg-white px-3 text-sm"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {STATUSES.map((value) => (
                  <option key={value} value={value}>{value.replace(/_/g, " ")}</option>
                ))}
              </select>
            </Field>
            <Field label="Notes">
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
            <div className="space-y-2">
              {activeServices.map((service) => (
                <div key={service.id} className="flex items-center justify-between gap-3">
                  <span className="text-sm">{service.name}</span>
                  <Input
                    className="w-20"
                    type="number"
                    min="0"
                    value={qty[`service:${service.id}`] ?? ""}
                    onChange={(e) => setQty((current) => ({ ...current, [`service:${service.id}`]: e.target.value }))}
                  />
                </div>
              ))}
              {activeDeals.map((deal) => (
                <div key={deal.id} className="flex items-center justify-between gap-3">
                  <span className="text-sm">{deal.name}</span>
                  <Input
                    className="w-20"
                    type="number"
                    min="0"
                    value={qty[`deal:${deal.id}`] ?? ""}
                    onChange={(e) => setQty((current) => ({ ...current, [`deal:${deal.id}`]: e.target.value }))}
                  />
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            {editing && (
              <Button variant="outline" size="icon" aria-label="Delete" onClick={() => void remove(editing)}>
                <Trash2 />
              </Button>
            )}
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button disabled={saving || !date || !time} onClick={() => void save()}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!paying} onOpenChange={(open) => !open && setPaying(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Collect payment {paying ? `#${paying.appointmentNumber}` : ""}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2">
            <Button variant={payMethod === "CASH" ? "default" : "outline"} onClick={() => setPayMethod("CASH")}>
              Cash
            </Button>
            <Button variant={payMethod === "ONLINE" ? "default" : "outline"} onClick={() => setPayMethod("ONLINE")}>
              Online
            </Button>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaying(null)}>Cancel</Button>
            <Button disabled={saving} onClick={() => void collect()}>Mark paid</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
