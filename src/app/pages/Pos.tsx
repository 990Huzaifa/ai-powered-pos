import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  Loader2,
  Printer,
} from "lucide-react";
import { toast } from "sonner";
import { useRestaurants } from "../components/RestaurantContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { Badge } from "../components/ui/badge";
import { Separator } from "../components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { EmptyState, ErrorState, LoadingRows } from "../components/PageParts";
import {
  apiGet,
  apiPost,
  errMsg,
  formatMoney,
  getAuthSession,
  hasFbrModule,
  printOrderReceipt,
  unwrapList,
  useAsync,
  type Customer,
  type Deal,
  type ItemVariant,
  type MenuCategory,
  type MenuItem,
  type Order,
} from "@/app/utils";
import { cn } from "../components/ui/utils";

type CartLine = {
  key: string;
  kind: "item" | "deal";
  menuItemId?: string;
  dealId?: string;
  name: string;
  variantId?: string;
  variantName?: string;
  detail?: string;
  unitPrice: string;
  quantity: number;
  instructions?: string;
};

type PaymentChoice = "OFFLINE" | "ONLINE";
type CatalogMode = "items" | "deals";

const WALK_IN_VALUE = "__walkin__";

function isWalkIn(customer?: Customer | null) {
  return customer?.source === "WALK_IN" || customer?.waId === "walkin";
}

function itemLineKey(menuItemId: string, variantId?: string) {
  return `item:${menuItemId}:${variantId ?? "base"}`;
}

function dealLineKey(dealId: string) {
  return `deal:${dealId}`;
}

function unitPriceFor(item: MenuItem, variant?: ItemVariant | null) {
  return variant?.price ?? item.basePrice;
}

function dealDetail(deal: Deal) {
  return (deal.items ?? [])
    .map((item) => `${item.quantity}× ${item.name}${item.variantName ? ` (${item.variantName})` : ""}`)
    .join(", ");
}

export default function PosPage() {
  const navigate = useNavigate();
  const { selectedId, selected, loading: restaurantsLoading } = useRestaurants();
  const restaurantId = selectedId;

  const categories = useAsync(
    async () =>
      unwrapList<MenuCategory>(
        await apiGet(`/tenant/menu/categories?restaurantId=${encodeURIComponent(restaurantId)}`),
      ),
    [restaurantId],
    Boolean(restaurantId),
  );
  const items = useAsync(
    async () =>
      unwrapList<MenuItem>(
        await apiGet(`/tenant/menu/items?restaurantId=${encodeURIComponent(restaurantId)}`),
      ),
    [restaurantId],
    Boolean(restaurantId),
  );
  const deals = useAsync(
    async () =>
      unwrapList<Deal>(
        await apiGet(`/tenant/menu/deals?restaurantId=${encodeURIComponent(restaurantId)}`),
      ),
    [restaurantId],
    Boolean(restaurantId),
  );
  const customers = useAsync(
    async () =>
      unwrapList<Customer>(
        await apiGet(`/tenant/customers?restaurantId=${encodeURIComponent(restaurantId)}`),
      ),
    [restaurantId],
    Boolean(restaurantId),
  );

  const [mode, setMode] = useState<CatalogMode>("items");
  const [categoryId, setCategoryId] = useState("all");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerId, setCustomerId] = useState(WALK_IN_VALUE);
  const [customerName, setCustomerName] = useState("Walk-in");
  const [customerPhone, setCustomerPhone] = useState("");
  const [buyerNtnCnic, setBuyerNtnCnic] = useState("");
  const [note, setNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentChoice>("OFFLINE");
  const [tenderType, setTenderType] = useState("CASH");
  const fbrOn = hasFbrModule();
  const [fbrTax, setFbrTax] = useState("0");
  const [fbrTotal, setFbrTotal] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [variantPick, setVariantPick] = useState<MenuItem | null>(null);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);

  const walkInCustomer = useMemo(
    () => (customers.data ?? []).find((customer) => isWalkIn(customer)) ?? null,
    [customers.data],
  );

  useEffect(() => {
    setCart([]);
    setMode("items");
    setCategoryId("all");
    setQuery("");
    setNote("");
    setPaymentMethod("OFFLINE");
    setCustomerId(WALK_IN_VALUE);
    setCustomerName("Walk-in");
    setCustomerPhone("");
  }, [restaurantId]);

  useEffect(() => {
    if (!customers.data) return;
    if (customerId === WALK_IN_VALUE || !customers.data.some((c) => c.id === customerId)) {
      setCustomerId(walkInCustomer?.id ?? WALK_IN_VALUE);
      setCustomerName(walkInCustomer?.displayName || "Walk-in");
      setCustomerPhone("");
    }
  }, [customers.data, walkInCustomer, customerId]);

  const availableItems = useMemo(
    () =>
      (items.data ?? []).filter(
        (item) =>
          item.active &&
          item.available &&
          (categoryId === "all" || (item.category?.id ?? item.categoryId) === categoryId) &&
          (!query.trim() || item.name.toLowerCase().includes(query.trim().toLowerCase())),
      ),
    [items.data, categoryId, query],
  );

  const availableDeals = useMemo(() => {
    const now = Date.now();
    return (deals.data ?? []).filter((deal) => {
      if (!deal.active || !deal.available) return false;
      if (deal.startsAt && new Date(deal.startsAt).getTime() > now) return false;
      if (deal.endsAt && new Date(deal.endsAt).getTime() <= now) return false;
      if (query.trim() && !deal.name.toLowerCase().includes(query.trim().toLowerCase())) return false;
      return true;
    });
  }, [deals.data, query]);

  const cartTotal = useMemo(
    () => cart.reduce((sum, line) => sum + Number(line.unitPrice) * line.quantity, 0),
    [cart],
  );

  useEffect(() => {
    if (!fbrOn || !restaurantId) {
      setFbrTax("0");
      setFbrTotal(null);
      return;
    }
    let cancelled = false;
    void apiGet<{ tax?: string; total?: string }>(
      `/tenant/fbr/quote?restaurantId=${encodeURIComponent(restaurantId)}&subtotal=${cartTotal}&tender=${encodeURIComponent(tenderType)}&paymentMethod=${paymentMethod === "ONLINE" ? "ONLINE" : "COD"}`,
    )
      .then((quote) => {
        if (cancelled) return;
        setFbrTax(quote.tax || "0");
        setFbrTotal(quote.total || String(cartTotal));
      })
      .catch(() => {
        if (!cancelled) {
          setFbrTax("0");
          setFbrTotal(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [fbrOn, restaurantId, cartTotal, tenderType, paymentMethod]);
  const cartCount = useMemo(() => cart.reduce((sum, line) => sum + line.quantity, 0), [cart]);
  const selectedIsWalkIn = customerId === WALK_IN_VALUE || customerId === walkInCustomer?.id;

  const addItemLine = (item: MenuItem, variant?: ItemVariant | null) => {
    const key = itemLineKey(item.id, variant?.id);
    setCart((current) => {
      const existing = current.find((line) => line.key === key);
      if (existing) {
        return current.map((line) =>
          line.key === key ? { ...line, quantity: Math.min(99, line.quantity + 1) } : line,
        );
      }
      return [
        ...current,
        {
          key,
          kind: "item",
          menuItemId: item.id,
          name: item.name,
          variantId: variant?.id,
          variantName: variant?.name,
          unitPrice: unitPriceFor(item, variant),
          quantity: 1,
        },
      ];
    });
  };

  const addDealLine = (deal: Deal) => {
    const key = dealLineKey(deal.id);
    setCart((current) => {
      const existing = current.find((line) => line.key === key);
      if (existing) {
        return current.map((line) =>
          line.key === key ? { ...line, quantity: Math.min(99, line.quantity + 1) } : line,
        );
      }
      return [
        ...current,
        {
          key,
          kind: "deal",
          dealId: deal.id,
          name: deal.name,
          detail: dealDetail(deal),
          unitPrice: deal.price,
          quantity: 1,
        },
      ];
    });
  };

  const onPickItem = (item: MenuItem) => {
    const variants = (item.variants ?? []).filter((v) => v.available);
    if (variants.length > 0) {
      setVariantPick(item);
      return;
    }
    addItemLine(item);
  };

  const setQty = (key: string, quantity: number) => {
    setCart((current) => {
      if (quantity <= 0) return current.filter((line) => line.key !== key);
      return current.map((line) => (line.key === key ? { ...line, quantity: Math.min(99, quantity) } : line));
    });
  };

  const selectCustomer = (id: string) => {
    setCustomerId(id);
    if (id === WALK_IN_VALUE || id === walkInCustomer?.id) {
      setCustomerName(walkInCustomer?.displayName || "Walk-in");
      setCustomerPhone("");
      return;
    }
    const customer = (customers.data ?? []).find((row) => row.id === id);
    setCustomerName(customer?.displayName || "");
    setCustomerPhone(customer?.phone || (customer?.waId?.startsWith("pos:") ? "" : customer?.waId) || "");
  };

  const clearCart = () => {
    setCart([]);
    setNote("");
    setPaymentMethod("OFFLINE");
    setTenderType("CASH");
    setCustomerId(walkInCustomer?.id ?? WALK_IN_VALUE);
    setCustomerName(walkInCustomer?.displayName || "Walk-in");
    setCustomerPhone("");
    setBuyerNtnCnic("");
  };

  const placeOrder = async () => {
    if (!restaurantId) {
      toast.error("Select a brand first");
      return;
    }
    const activeBranch = getAuthSession()?.activeBranch;
    if (!activeBranch) {
      toast.error("Select a branch first");
      return;
    }
    if (!cart.length) {
      toast.error("Add items to the cart");
      return;
    }
    setPlacing(true);
    try {
      const useWalkIn =
        customerId === WALK_IN_VALUE ||
        customerId === walkInCustomer?.id ||
        (!customerPhone.trim() && (!customerName.trim() || customerName.trim().toLowerCase() === "walk-in"));

      const order = await apiPost<Order>("/tenant/orders", {
        restaurantId,
        paymentMethod,
        tenderType: fbrOn ? tenderType : undefined,
        buyerNtnCnic: fbrOn && buyerNtnCnic.trim() ? buyerNtnCnic.trim() : undefined,
        ...(useWalkIn
          ? {}
          : {
              customerName: customerName.trim() || undefined,
              customerPhone: customerPhone.trim() || undefined,
            }),
        note: note.trim() || undefined,
        items: cart.map((line) =>
          line.kind === "deal"
            ? {
                dealId: line.dealId,
                quantity: line.quantity,
                instructions: line.instructions,
              }
            : {
                menuItemId: line.menuItemId,
                variantId: line.variantId,
                quantity: line.quantity,
                instructions: line.instructions,
              },
        ),
      });
      toast.success(`Order ${order.orderNumber} placed`);
      clearCart();
      setPlacedOrder(order);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setPlacing(false);
    }
  };

  const printPlacedSlip = () => {
    if (!placedOrder) return;
    try {
      printOrderReceipt(placedOrder);
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  if (!restaurantsLoading && !restaurantId) {
    return <EmptyState message="Create a brand before using POS." />;
  }

  const catalogLoading = mode === "items" ? items.loading || categories.loading : deals.loading;
  const catalogError = mode === "items" ? items.error : deals.error;
  const catalogRetry = mode === "items" ? items.reload : deals.reload;
  const catalogEmpty = mode === "items" ? !availableItems.length : !availableDeals.length;

  return (
    <div className="-mx-4 -mb-6 flex min-h-0 flex-1 flex-col overflow-hidden bg-[linear-gradient(180deg,#f7f7f7_0%,#efefef_100%)] md:-mx-6 md:rounded-tl-2xl md:border md:border-border/50 md:border-b-0 md:border-r-0">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border/70 bg-white/90 px-4 py-2.5 backdrop-blur md:px-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-lg font-bold tracking-tight">POS</h1>
            <span className="hidden text-muted-foreground sm:inline">·</span>
            <p className="truncate text-sm text-muted-foreground">{selected?.name ?? "Select brand"}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border bg-muted/40 p-0.5">
            <ModeChip active={mode === "items"} label="Items" onClick={() => setMode("items")} />
            <ModeChip active={mode === "deals"} label="Deals" onClick={() => setMode("deals")} />
          </div>
          <Badge variant="secondary" className="gap-1.5 rounded-lg px-2.5 py-1 text-xs">
            <ShoppingBag className="size-3.5" />
            {cartCount}
          </Badge>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 overflow-hidden lg:grid-cols-[1fr_22rem] xl:grid-cols-[1fr_24rem]">
        <section className="flex min-h-0 min-w-0 flex-col border-r border-border/60">
          <div className="shrink-0 space-y-2.5 border-b border-border/60 bg-white/70 px-4 py-3 backdrop-blur">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-10 rounded-xl border-border/70 bg-white pl-9 shadow-sm"
                placeholder={mode === "items" ? "Search menu…" : "Search deals…"}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            {mode === "items" ? (
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                <CategoryChip active={categoryId === "all"} onClick={() => setCategoryId("all")} label="All" />
                {(categories.data ?? [])
                  .filter((c) => c.active)
                  .map((c) => (
                    <CategoryChip
                      key={c.id}
                      active={categoryId === c.id}
                      onClick={() => setCategoryId(c.id)}
                      label={c.name}
                    />
                  ))}
              </div>
            ) : null}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3 md:p-4">
            {catalogLoading ? (
              <LoadingRows rows={8} />
            ) : catalogError ? (
              <ErrorState message={catalogError} onRetry={catalogRetry} />
            ) : catalogEmpty ? (
              <EmptyState message={mode === "items" ? "No menu items for this brand." : "No deals available."} />
            ) : mode === "items" ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                {availableItems.map((item) => {
                  const variants = (item.variants ?? []).filter((v) => v.available);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onPickItem(item)}
                      className="group flex min-h-[7.5rem] flex-col rounded-xl border border-border/70 bg-white p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-foreground hover:shadow-md active:translate-y-0 active:scale-[0.99]"
                    >
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <div className="flex size-8 items-center justify-center rounded-lg bg-foreground text-xs font-semibold text-background">
                          {item.name.slice(0, 1).toUpperCase()}
                        </div>
                        {variants.length ? (
                          <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            {variants.length} opt
                          </span>
                        ) : null}
                      </div>
                      <p className="line-clamp-2 text-sm font-semibold leading-snug">{item.name}</p>
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                        {item.category?.name ?? "Menu"}
                      </p>
                      <p className="mt-auto pt-2 font-display text-sm font-bold tracking-tight">
                        {formatMoney(item.basePrice, item.currency)}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {availableDeals.map((deal) => (
                  <button
                    key={deal.id}
                    type="button"
                    onClick={() => addDealLine(deal)}
                    className="flex flex-col rounded-xl border border-border/70 bg-white p-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-foreground hover:shadow-md active:translate-y-0 active:scale-[0.99]"
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <Badge variant="secondary" className="rounded-md">Deal</Badge>
                      {deal.savings && Number(deal.savings) > 0 ? (
                        <span className="text-[11px] font-medium text-muted-foreground">
                          Save {formatMoney(deal.savings, deal.currency)}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-sm font-semibold leading-snug">{deal.name}</p>
                    <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                      {dealDetail(deal) || deal.description || "Bundle deal"}
                    </p>
                    <div className="mt-auto flex items-end justify-between gap-2 pt-2.5">
                      <p className="font-display text-sm font-bold">{formatMoney(deal.price, deal.currency)}</p>
                      {deal.listPrice && Number(deal.listPrice) > Number(deal.price) ? (
                        <p className="text-[11px] text-muted-foreground line-through">
                          {formatMoney(deal.listPrice, deal.currency)}
                        </p>
                      ) : null}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <aside className="flex min-h-0 min-w-0 flex-col bg-white shadow-[inset_1px_0_0_rgba(0,0,0,0.02)]">
          <div className="flex shrink-0 items-center justify-between border-b border-border/60 px-4 py-2.5">
            <div>
              <h2 className="font-display text-base font-bold">Cart</h2>
              <p className="text-[11px] text-muted-foreground">{cartCount} line{cartCount === 1 ? "" : "s"}</p>
            </div>
            {cart.length > 0 && (
              <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={clearCart}>
                Clear
              </Button>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
            {!cart.length ? (
              <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border/80 bg-muted/20 px-4 text-center">
                <ShoppingBag className="size-7 text-muted-foreground/70" />
                <p className="text-sm font-medium">Cart is empty</p>
                <p className="text-xs text-muted-foreground">Tap menu items to start an order.</p>
              </div>
            ) : (
              <ul className="space-y-2">
                {cart.map((line) => (
                  <li key={line.key} className="rounded-xl border border-border/70 bg-[#fafafa] p-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-sm font-semibold">{line.name}</p>
                          {line.kind === "deal" ? <Badge variant="outline" className="h-5 px-1.5 text-[10px]">Deal</Badge> : null}
                        </div>
                        {line.variantName ? (
                          <p className="text-[11px] text-muted-foreground">{line.variantName}</p>
                        ) : null}
                        {line.detail ? (
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">{line.detail}</p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                        onClick={() => setQty(line.key, 0)}
                        aria-label="Remove"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          className="size-7 rounded-lg"
                          onClick={() => setQty(line.key, line.quantity - 1)}
                        >
                          <Minus className="size-3" />
                        </Button>
                        <span className="w-5 text-center text-sm font-semibold">{line.quantity}</span>
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          className="size-7 rounded-lg"
                          onClick={() => setQty(line.key, line.quantity + 1)}
                        >
                          <Plus className="size-3" />
                        </Button>
                      </div>
                      <p className="text-sm font-semibold">{formatMoney(Number(line.unitPrice) * line.quantity)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="shrink-0 space-y-2.5 border-t border-border/60 bg-white p-3.5 pb-4">
            <Select
              value={customerId === walkInCustomer?.id ? walkInCustomer.id : customerId}
              onValueChange={selectCustomer}
            >
              <SelectTrigger className="h-9 rounded-lg">
                <SelectValue placeholder="Customer" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={walkInCustomer?.id ?? WALK_IN_VALUE}>Walk-in</SelectItem>
                {(customers.data ?? [])
                  .filter((customer) => !isWalkIn(customer))
                  .map((customer) => (
                    <SelectItem key={customer.id} value={customer.id}>
                      {customer.displayName || customer.phone || customer.waId}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            {!selectedIsWalkIn ? (
              <div className="grid gap-2">
                <Input
                  className="h-9"
                  placeholder="Customer name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                />
                <Input
                  className="h-9"
                  placeholder="Phone"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                />
              </div>
            ) : null}
            <Textarea
              placeholder="Order note (optional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              className="min-h-[64px] resize-none rounded-lg"
            />
            <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-border/70 bg-muted/30 p-1">
              <PayChip
                active={paymentMethod === "OFFLINE"}
                label="Cash"
                onClick={() => {
                  setPaymentMethod("OFFLINE");
                  setTenderType("CASH");
                }}
              />
              <PayChip
                active={paymentMethod === "ONLINE"}
                label="Online"
                onClick={() => {
                  setPaymentMethod("ONLINE");
                  setTenderType("ONLINE");
                }}
              />
            </div>
            {fbrOn ? (
              <Input
                className="h-9"
                placeholder="Buyer NTN / CNIC"
                value={buyerNtnCnic}
                onChange={(e) => setBuyerNtnCnic(e.target.value)}
              />
            ) : null}
            {fbrOn ? (
              <div className="grid grid-cols-3 gap-1.5">
                {(["CASH", "CARD", "QR"] as const).map((tender) => (
                  <PayChip
                    key={tender}
                    active={tenderType === tender}
                    label={tender === "CASH" ? "Cash" : tender === "CARD" ? "Card" : "QR"}
                    onClick={() => {
                      setTenderType(tender);
                      setPaymentMethod(tender === "CASH" ? "OFFLINE" : "ONLINE");
                    }}
                  />
                ))}
              </div>
            ) : null}
            <Separator />
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Total</p>
                <p className="font-display text-xl font-bold leading-none">{formatMoney(fbrTotal ?? cartTotal)}</p>
                {fbrOn && Number(fbrTax) > 0 ? (
                  <p className="mt-1 text-xs text-muted-foreground">Tax {formatMoney(fbrTax)}</p>
                ) : null}
              </div>
              <Button className="h-11 min-w-[8.5rem] rounded-xl" disabled={placing || !cart.length} onClick={placeOrder}>
                {placing ? <Loader2 className="animate-spin" /> : null}
                Place order
              </Button>
            </div>
          </div>
        </aside>
      </div>

      <Dialog
        open={!!placedOrder}
        onOpenChange={(open) => {
          if (!open) setPlacedOrder(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Order #{placedOrder?.orderNumber} placed</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Print the roller slip now, or open the order details.
          </p>
          <div className="rounded-xl border bg-muted/40 px-4 py-3 text-sm">
            <div className="flex justify-between gap-3">
              <span>Total</span>
              <span className="font-semibold">{formatMoney(placedOrder?.total, placedOrder?.currency)}</span>
            </div>
            <div className="mt-1 flex justify-between gap-3 text-muted-foreground">
              <span>Customer</span>
              <span>{placedOrder?.customer?.displayName || "Walk-in"}</span>
            </div>
          </div>
          <DialogFooter className="flex-col gap-2 sm:flex-col">
            <Button onClick={printPlacedSlip}>
              <Printer /> Print slip
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                const id = placedOrder?.id;
                setPlacedOrder(null);
                if (id) navigate(`/orders/${id}`);
              }}
            >
              View order
            </Button>
            <Button variant="ghost" onClick={() => setPlacedOrder(null)}>
              New order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!variantPick} onOpenChange={(open) => !open && setVariantPick(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{variantPick?.name}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-2">
            <button
              type="button"
              className="flex items-center justify-between rounded-xl border px-4 py-3 text-left hover:border-foreground"
              onClick={() => {
                if (!variantPick) return;
                addItemLine(variantPick);
                setVariantPick(null);
              }}
            >
              <span>Regular</span>
              <span className="font-semibold">{formatMoney(variantPick?.basePrice, variantPick?.currency)}</span>
            </button>
            {(variantPick?.variants ?? [])
              .filter((v) => v.available)
              .map((variant) => (
                <button
                  key={variant.id}
                  type="button"
                  className="flex items-center justify-between rounded-xl border px-4 py-3 text-left hover:border-foreground"
                  onClick={() => {
                    if (!variantPick) return;
                    addItemLine(variantPick, variant);
                    setVariantPick(null);
                  }}
                >
                  <span>{variant.name}</span>
                  <span className="font-semibold">{formatMoney(variant.price, variantPick?.currency)}</span>
                </button>
              ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setVariantPick(null)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ModeChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-md px-3 py-1.5 text-xs font-semibold transition",
        active ? "bg-foreground text-background shadow-sm" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </button>
  );
}

function CategoryChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "shrink-0 rounded-lg border px-2.5 py-1 text-xs font-medium transition",
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border/70 bg-white text-muted-foreground hover:border-foreground/40 hover:text-foreground",
      )}
    >
      {label}
    </button>
  );
}

function PayChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-md px-3 py-2 text-sm font-semibold transition",
        active ? "bg-foreground text-background shadow-sm" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </button>
  );
}
