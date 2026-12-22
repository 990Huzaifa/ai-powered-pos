import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { EmptyState, PageHeader } from "../components/PageParts";
import { useRestaurants } from "../components/RestaurantContext";
import { apiGet, apiPost, errMsg, formatMoney, getAuthSession, unwrapList, useAsync } from "@/app/utils";

type Service = { id: string; name: string; price: string; durationMinutes: number; active: boolean };
type Deal = {
  id: string;
  name: string;
  price: string;
  durationMinutes?: number;
  active: boolean;
  available: boolean;
  items?: { quantity: number; service?: { name: string } }[];
};
type CartLine = {
  key: string;
  kind: "service" | "deal";
  id: string;
  name: string;
  detail: string;
  unitPrice: number;
  quantity: number;
};
type Customer = { id: string; displayName: string; phone?: string; isWalkIn?: boolean };

export default function SalonPos() {
  const { selectedId } = useRestaurants();
  const session = getAuthSession();
  const services = useAsync(
    async () => unwrapList<Service>(await apiGet(`/tenant/services${selectedId ? `?salonId=${selectedId}` : ""}`)),
    [selectedId],
  );
  const deals = useAsync(
    async () => unwrapList<Deal>(await apiGet(`/tenant/services/deals${selectedId ? `?salonId=${selectedId}` : ""}`)),
    [selectedId],
  );
  const customers = useAsync(
    async () => unwrapList<Customer>(await apiGet(`/tenant/customers${selectedId ? `?restaurantId=${selectedId}` : ""}`)),
    [selectedId],
  );
  const [mode, setMode] = useState<"services" | "deals">("services");
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [date, setDate] = useState(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`);
  const [time, setTime] = useState(`${pad(now.getHours())}:${pad(now.getMinutes())}`);
  const [saving, setSaving] = useState(false);
  const [customerId, setCustomerId] = useState("walkin");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "ONLINE">("CASH");
  const walkIn = (customers.data ?? []).find((row) => row.isWalkIn);
  const selectableCustomers = (customers.data ?? []).filter((row) => !row.isWalkIn);
  const activeServices = (services.data ?? []).filter((s) => s.active);
  const activeDeals = (deals.data ?? []).filter((d) => d.active && d.available);
  const total = useMemo(() => cart.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0), [cart]);

  const addLine = (line: Omit<CartLine, "quantity">) => {
    setCart((current) => {
      const existing = current.find((row) => row.key === line.key);
      if (existing) {
        return current.map((row) =>
          row.key === line.key ? { ...row, quantity: Math.min(99, row.quantity + 1) } : row,
        );
      }
      return [...current, { ...line, quantity: 1 }];
    });
  };

  const setQty = (key: string, quantity: number) => {
    setCart((current) => {
      if (quantity <= 0) return current.filter((row) => row.key !== key);
      return current.map((row) => (row.key === key ? { ...row, quantity: Math.min(99, quantity) } : row));
    });
  };

  const checkout = async () => {
    if (!selectedId || !session?.activeBranch?.id || !cart.length) return;
    setSaving(true);
    try {
      await apiPost("/tenant/appointments", {
        salonId: selectedId,
        branchId: session.activeBranch.id,
        customerId: customerId === "walkin" ? walkIn?.id : customerId,
        items: cart.map((line) =>
          line.kind === "deal"
            ? { dealId: line.id, quantity: line.quantity }
            : { serviceId: line.id, quantity: line.quantity },
        ),
        startsAt: new Date(`${date}T${time}`).toISOString(),
        payNow: true,
        paymentMethod,
      });
      toast.success(paymentMethod === "ONLINE" ? "Appointment completed. Payment pending." : "Appointment completed");
      setCart([]);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const loading = services.loading || deals.loading;
  const error = services.error || deals.error;
  const empty = mode === "services" ? !activeServices.length : !activeDeals.length;

  return (
    <>
      <PageHeader title="POS" />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="mb-4 flex gap-2">
        <Button variant={mode === "services" ? "default" : "outline"} onClick={() => setMode("services")}>
          Services
        </Button>
        <Button variant={mode === "deals" ? "default" : "outline"} onClick={() => setMode("deals")}>
          Deals
        </Button>
      </div>
      {!loading && empty ? (
        <Card>
          <EmptyState message={mode === "services" ? "Add a service first." : "Add a deal first."} />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
          <div className="grid gap-3 sm:grid-cols-2">
            {mode === "services"
              ? activeServices.map((service) => (
                  <button
                    key={service.id}
                    type="button"
                    onClick={() =>
                      addLine({
                        key: `service:${service.id}`,
                        kind: "service",
                        id: service.id,
                        name: service.name,
                        detail: `${service.durationMinutes} min`,
                        unitPrice: Number(service.price),
                      })
                    }
                    className="rounded-2xl border bg-white p-4 text-left"
                  >
                    <div className="font-medium">{service.name}</div>
                    <div className="text-sm opacity-80">
                      {service.durationMinutes} min · {formatMoney(service.price)}
                    </div>
                  </button>
                ))
              : activeDeals.map((deal) => (
                  <button
                    key={deal.id}
                    type="button"
                    onClick={() =>
                      addLine({
                        key: `deal:${deal.id}`,
                        kind: "deal",
                        id: deal.id,
                        name: deal.name,
                        detail: (deal.items ?? [])
                          .map((item) => `${item.quantity}x ${item.service?.name ?? "Service"}`)
                          .join(", "),
                        unitPrice: Number(deal.price),
                      })
                    }
                    className="rounded-2xl border bg-white p-4 text-left"
                  >
                    <div className="font-medium">{deal.name}</div>
                    <div className="text-sm opacity-80">
                      {(deal.items ?? [])
                        .map((item) => `${item.quantity}x ${item.service?.name ?? "Service"}`)
                        .join(", ") || "Deal"}{" "}
                      · {formatMoney(deal.price)}
                    </div>
                  </button>
                ))}
          </div>
          <Card className="h-fit p-4">
            <div className="mb-3 font-medium">Checkout</div>
            <div className="mb-3">
              <Select value={customerId} onValueChange={setCustomerId}>
                <SelectTrigger>
                  <SelectValue placeholder="Customer" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="walkin">Walk-in</SelectItem>
                  {selectableCustomers.map((customer) => (
                    <SelectItem key={customer.id} value={customer.id}>
                      {customer.displayName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="mb-3 grid grid-cols-2 gap-2">
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
            <div className="mb-4 space-y-2">
              {cart.map((line) => (
                <div key={line.key} className="flex items-center justify-between gap-2 text-sm">
                  <div>
                    <div className="font-medium">{line.name}</div>
                    <div className="text-muted-foreground">{formatMoney(String(line.unitPrice))}</div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button size="sm" variant="outline" onClick={() => setQty(line.key, line.quantity - 1)}>
                      -
                    </Button>
                    <span className="w-6 text-center">{line.quantity}</span>
                    <Button size="sm" variant="outline" onClick={() => setQty(line.key, line.quantity + 1)}>
                      +
                    </Button>
                  </div>
                </div>
              ))}
              {!cart.length && <div className="text-sm text-muted-foreground">No services selected.</div>}
            </div>
            <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-lg border bg-muted/30 p-1">
              <Button
                type="button"
                variant={paymentMethod === "CASH" ? "default" : "ghost"}
                onClick={() => setPaymentMethod("CASH")}
              >
                Cash
              </Button>
              <Button
                type="button"
                variant={paymentMethod === "ONLINE" ? "default" : "ghost"}
                onClick={() => setPaymentMethod("ONLINE")}
              >
                Online
              </Button>
            </div>
            <div className="mb-4 text-lg font-semibold">{formatMoney(String(total))}</div>
            <Button className="w-full" disabled={!cart.length || saving} onClick={() => void checkout()}>
              Complete
            </Button>
          </Card>
        </div>
      )}
    </>
  );
}
