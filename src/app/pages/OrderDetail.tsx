import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, Loader2, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { Badge } from "../components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { ConfirmDialog, DataState, Field, PageHeader } from "../components/PageParts";
import { StatusBadge } from "../components/StatusBadge";
import {
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  hasFbrModule,
  channelLabel,
  displayStatus,
  errMsg,
  formatDate,
  formatMoney,
  fulfillmentLabel,
  hasPermission,
  nextStatuses,
  paymentMethodLabel,
  primaryActionLabel,
  printOrderReceipt,
  unwrapList,
  useAsync,
  type Order,
  type Rider,
} from "@/app/utils";

const DELIVERY_STATUSES = ["PENDING", "DISPATCHED", "DELIVERED", "FAILED"];

export default function OrderDetail() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { data: order, loading, error, reload } = useAsync(() => apiGet<Order>(`/tenant/orders/${id}`), [id]);
  const [statusOpen, setStatusOpen] = useState(false);
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [acting, setActing] = useState(false);
  const canDelete = hasPermission("ORDER_DELETE");
  const canManage = hasPermission("ORDER_MANAGE");
  const canDelivery = hasPermission("DELIVERY_MANAGE");

  const delivery = order?.delivery ?? order?.deliveryRecord ?? null;
  const history = order?.statusHistory ?? order?.history ?? [];
  const items = order?.items ?? [];
  const address =
    order?.addressSnapshot && typeof order.addressSnapshot.address === "string"
      ? order.addressSnapshot.address
      : order?.addressSnapshot
        ? Object.entries(order.addressSnapshot)
            .filter(([key, value]) => key !== "note" && key !== "channel" && key !== "fulfillmentType" && typeof value === "string" && value)
            .map(([, value]) => value)
            .join(", ")
        : "";
  const note =
    order?.addressSnapshot && typeof order.addressSnapshot.note === "string"
      ? order.addressSnapshot.note
      : "";

  const allowed = useMemo(
    () => order?.allowedNextStatuses ?? nextStatuses(order?.fulfillmentType, order?.status ?? ""),
    [order],
  );
  const primary = order ? primaryActionLabel(order.status, order.fulfillmentType) : null;
  const primaryStatus = allowed[0];
  const latestPayment = order?.payments?.[0];
  const isOnline = order?.paymentMethod === "ONLINE";
  const canVerifyOnline =
    isOnline &&
    (order?.paymentStatus === "PENDING" || Boolean(latestPayment?.proofUrl)) &&
    order?.paymentStatus !== "PAID";
  const waitingScreenshot = isOnline && order?.paymentStatus === "UNPAID" && order?.status === "PENDING_PAYMENT";
  const needsPaymentAction =
    !isOnline &&
    (order?.paymentStatus === "PENDING" || order?.paymentStatus === "UNPAID" || order?.status === "PENDING_PAYMENT");
  const isDelivery = order?.fulfillmentType === "DELIVERY";

  const advance = async (status: string, reason?: string) => {
    if (!order) return;
    setActing(true);
    try {
      await apiPatch(`/tenant/orders/${order.id}/status`, {
        status,
        ...(reason ? { reason } : {}),
      });
      toast.success("Order updated");
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setActing(false);
    }
  };

  const markPaid = async () => {
    if (!order) return;
    setActing(true);
    try {
      await apiPatch(`/tenant/orders/${order.id}/payment`, { status: "PAID" });
      toast.success(isOnline ? "Payment verified" : "Payment marked paid");
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setActing(false);
    }
  };

  const remove = async () => {
    if (!order) return;
    setActing(true);
    try {
      await apiDelete(`/tenant/orders/${order.id}`);
      toast.success("Order deleted");
      navigate("/orders");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setActing(false);
      setDeleteOpen(false);
    }
  };

  return (
    <>
      <PageHeader
        title={order ? `Order #${order.orderNumber}` : "Order"}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/orders">
                <ArrowLeft /> Back
              </Link>
            </Button>
            {order && (
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    try {
                      printOrderReceipt(order);
                    } catch (err) {
                      toast.error(errMsg(err));
                    }
                  }}
                >
                  <Printer /> Print slip
                </Button>
                {isDelivery && canDelivery && (
                  <Button variant="outline" onClick={() => setDeliveryOpen(true)}>
                    Delivery
                  </Button>
                )}
                {canManage && (
                  <Button variant="outline" onClick={() => setStatusOpen(true)}>
                    Update status
                  </Button>
                )}
                {canDelete && (
                  <Button variant="destructive" onClick={() => setDeleteOpen(true)} disabled={acting}>
                    <Trash2 /> Delete
                  </Button>
                )}
              </>
            )}
          </>
        }
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={order ? `Delete order #${order.orderNumber}?` : "Delete order?"}
        onConfirm={remove}
      />
      <DataState loading={loading} error={error} empty={!order} emptyMessage="Order not found." onRetry={reload}>
        {order && (
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    Tracking
                    <StatusBadge status={displayStatus(order.status, order.fulfillmentType)} />
                    <Badge variant="outline">{channelLabel(order.channel)}</Badge>
                    <Badge variant="secondary">{fulfillmentLabel(order.fulfillmentType)}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {canManage && (
                  <div className="flex flex-wrap gap-2">
                    {canVerifyOnline && (
                      <Button onClick={markPaid} disabled={acting}>
                        {acting && <Loader2 className="animate-spin" />} Verify payment
                      </Button>
                    )}
                    {needsPaymentAction && (
                      <Button onClick={markPaid} disabled={acting}>
                        {acting && <Loader2 className="animate-spin" />} Mark payment paid
                      </Button>
                    )}
                    {primary && primaryStatus && (
                      <Button
                        onClick={() => {
                          if (["CANCELLED", "REJECTED", "DELIVERY_FAILED"].includes(primaryStatus)) {
                            setStatusOpen(true);
                            return;
                          }
                          void advance(primaryStatus);
                        }}
                        disabled={acting}
                      >
                        {acting && <Loader2 className="animate-spin" />} {primary}
                      </Button>
                    )}
                    {allowed
                      .filter((status) => status !== primaryStatus)
                      .slice(0, 4)
                      .map((status) => (
                        <Button
                          key={status}
                          variant="outline"
                          disabled={acting}
                          onClick={() => {
                            if (["CANCELLED", "REJECTED", "DELIVERY_FAILED"].includes(status)) {
                              setStatusOpen(true);
                              return;
                            }
                            void advance(status);
                          }}
                        >
                          {displayStatus(status, order.fulfillmentType)}
                        </Button>
                      ))}
                  </div>
                  )}
                  <p className="text-sm text-muted-foreground">
                    {isDelivery
                      ? "Delivery flow: accept → prepare → ready → out for delivery → delivered."
                      : order.fulfillmentType === "SERVING"
                        ? "Serving flow: accept → prepare → ready to serve → served."
                        : "Pickup flow: accept → prepare → ready for pickup → picked up."}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    Items <StatusBadge status={order.paymentStatus} />
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {items.length ? (
                    <ul className="divide-y">
                      {items.map((it) => (
                        <li key={it.id} className="flex justify-between gap-3 py-2 text-sm">
                          <span>
                            <span className="font-medium">
                              {it.quantity ?? it.qty ?? 1} × {it.nameSnapshot || it.name || it.itemName || "Item"}
                            </span>
                            {(it.variantSnapshot || it.detailSnapshot) && (
                              <span className="mt-0.5 block text-xs text-muted-foreground">
                                {[it.variantSnapshot, it.detailSnapshot].filter(Boolean).join(" · ")}
                              </span>
                            )}
                          </span>
                          <span>{formatMoney(it.lineTotal ?? it.total ?? it.unitPrice, order.currency)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">No items.</p>
                  )}
                  <dl className="space-y-1 border-t pt-3 text-sm">
                    {(
                      [
                        ["Subtotal", order.subtotal],
                        ["Discount", order.discount],
                        ["Tax", order.tax],
                        ["Delivery fee", order.deliveryFee],
                      ] as const
                    ).map(([label, v]) => (
                      <div key={label} className="flex justify-between text-muted-foreground">
                        <dt>{label}</dt>
                        <dd>{formatMoney(v, order.currency)}</dd>
                      </div>
                    ))}
                    <div className="flex justify-between text-base font-semibold">
                      <dt>Total</dt>
                      <dd>{formatMoney(order.total, order.currency)}</dd>
                    </div>
                  </dl>
                  {order.fbr?.sale ? (
                    <div className="rounded-lg border px-3 py-2 text-sm">
                      <div className="flex justify-between gap-3">
                        <span className="text-muted-foreground">FBR</span>
                        <span>{order.fbr.sale.status}</span>
                      </div>
                      {order.fbr.sale.fbrInvoiceNumber ? (
                        <div className="mt-1 break-all text-xs">{order.fbr.sale.fbrInvoiceNumber}</div>
                      ) : null}
                      {order.fbr.sale.error ? (
                        <div className="mt-1 text-xs text-destructive">{order.fbr.sale.error}</div>
                      ) : null}
                      {hasFbrModule() && order.fbr.sale.id && order.fbr.sale.status !== "POSTED" ? (
                        <Button
                          className="mt-2"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            void apiPost(`/tenant/fbr/invoices/${order.fbr!.sale!.id}/retry`, {})
                              .then(() => {
                                toast.success("Retried");
                                reload();
                              })
                              .catch((err) => toast.error(errMsg(err)));
                          }}
                        >
                          Retry
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </div>

            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <Row label="Customer" value={order.customer?.displayName || order.customer?.phone} />
                  <Row label="Phone" value={order.customer?.phone} />
                  <Row label="Channel" value={channelLabel(order.channel)} />
                  <Row label="Fulfillment" value={fulfillmentLabel(order.fulfillmentType)} />
                  <Row label="Payment method" value={paymentMethodLabel(order.paymentMethod)} />
                  <Row label="Payment status" value={order.paymentStatus} />
                  <Row label="Placed" value={formatDate(order.createdAt)} />
                  <Row label="ETA" value={formatDate(order.estimatedDeliveryAt)} />
                  {isDelivery && <Row label="Address" value={address} />}
                  {note && <Row label="Note" value={note} />}
                  {order.cancellationReason && <Row label="Reason" value={order.cancellationReason} />}
                </CardContent>
              </Card>

              {isOnline && (
                <Card>
                  <CardHeader>
                    <CardTitle>Payment proof</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {latestPayment?.proofUrl ? (
                      <a href={latestPayment.proofUrl} target="_blank" rel="noreferrer">
                        <img
                          src={latestPayment.proofUrl}
                          alt="Payment screenshot"
                          className="max-h-64 w-full rounded-xl border object-contain bg-slate-50"
                        />
                      </a>
                    ) : (
                      <p className="text-muted-foreground">
                        {waitingScreenshot ? "Waiting for customer screenshot." : "No screenshot yet."}
                      </p>
                    )}
                    {canManage && canVerifyOnline && (
                      <Button onClick={markPaid} disabled={acting} className="w-full">
                        {acting && <Loader2 className="animate-spin" />} Verify payment
                      </Button>
                    )}
                  </CardContent>
                </Card>
              )}

              {isDelivery && (
                <Card>
                  <CardHeader>
                    <CardTitle>Delivery</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <Row label="Status" value={delivery?.status} />
                    <Row label="Rider" value={delivery?.rider?.fullName || delivery?.riderName} />
                    <Row label="Rider phone" value={delivery?.rider?.phone || delivery?.riderPhone} />
                    {delivery?.rider?.status ? <Row label="Rider status" value={delivery.rider.status} /> : null}
                    {delivery?.failureReason && <Row label="Failure" value={delivery.failureReason} />}
                  </CardContent>
                </Card>
              )}

              {history.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>History</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2 text-sm">
                      {history.map((h, i) => {
                        const status = h.toStatus || h.status || "";
                        return (
                          <li key={h.id ?? i} className="flex items-center justify-between gap-2">
                            <StatusBadge status={displayStatus(status, order.fulfillmentType)} />
                            <span className="text-xs text-muted-foreground">{formatDate(h.createdAt)}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        )}
      </DataState>

      {order && (
        <>
          <StatusDialog open={statusOpen} onOpenChange={setStatusOpen} order={order} onDone={reload} />
          {isDelivery && (
            <DeliveryDialog open={deliveryOpen} onOpenChange={setDeliveryOpen} order={order} onDone={reload} />
          )}
        </>
      )}
    </>
  );
}

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right">{value || "-"}</span>
    </div>
  );
}

type DialogProps = { open: boolean; onOpenChange: (o: boolean) => void; order: Order; onDone: () => void };

function StatusDialog({ open, onOpenChange, order, onDone }: DialogProps) {
  const options = order.allowedNextStatuses?.length
    ? order.allowedNextStatuses
    : nextStatuses(order.fulfillmentType, order.status);
  const [status, setStatus] = useState(options[0] ?? order.status);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      const next = order.allowedNextStatuses?.length
        ? order.allowedNextStatuses
        : nextStatuses(order.fulfillmentType, order.status);
      setStatus(next[0] ?? order.status);
      setReason("");
    }
  }, [open, order]);

  const save = async () => {
    setSaving(true);
    try {
      await apiPatch(`/tenant/orders/${order.id}/status`, {
        status,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      });
      toast.success("Status updated");
      onOpenChange(false);
      onDone();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Update status</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Next status">
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {options.map((s) => (
                  <SelectItem key={s} value={s}>
                    {displayStatus(s, order.fulfillmentType)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Reason">
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving || !options.length}>
            {saving && <Loader2 className="animate-spin" />} Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeliveryDialog({ open, onOpenChange, order, onDone }: DialogProps) {
  const current = order.delivery ?? order.deliveryRecord;
  const [status, setStatus] = useState("PENDING");
  const [riderId, setRiderId] = useState("");
  const [failureReason, setFailureReason] = useState("");
  const [saving, setSaving] = useState(false);
  const riders = useAsync(
    async () => unwrapList<Rider>(await apiGet("/tenant/riders?availableOnly=true")),
    [open],
    open,
  );

  const riderOptions = useMemo(() => {
    const list = riders.data ?? [];
    const assigned = current?.rider;
    if (assigned && !list.some((r) => r.id === assigned.id)) {
      return [assigned, ...list];
    }
    return list;
  }, [riders.data, current?.rider]);

  useEffect(() => {
    if (open) {
      setStatus(current?.status ?? "PENDING");
      setRiderId(current?.rider?.id ?? current?.riderId ?? "");
      setFailureReason(current?.failureReason ?? "");
    }
  }, [open, current?.status, current?.rider?.id, current?.riderId, current?.failureReason]);

  const save = async () => {
    setSaving(true);
    try {
      await apiPatch(`/tenant/orders/${order.id}/delivery`, {
        status,
        riderId: riderId || null,
        failureReason: status === "FAILED" ? failureReason.trim() || undefined : undefined,
      });
      toast.success("Delivery updated");
      onOpenChange(false);
      onDone();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delivery tracking</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Status">
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DELIVERY_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Assign rider">
            <Select
              value={riderId || "__none__"}
              onValueChange={(v) => setRiderId(v === "__none__" ? "" : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select rider" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">No rider</SelectItem>
                {riderOptions.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.fullName}
                    {r.phone ? ` · ${r.phone}` : ""}
                    {r.status === "ON_ROUTE" ? " (on route)" : r.status === "AVAILABLE" ? " (available)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          {status === "FAILED" && (
            <Field label="Failure reason">
              <Textarea value={failureReason} onChange={(e) => setFailureReason(e.target.value)} />
            </Field>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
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
