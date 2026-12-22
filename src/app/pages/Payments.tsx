import { useEffect, useMemo, useState } from "react";
import { Loader2, Undo2 } from "lucide-react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableSerialCell, TableSerialHead } from "../components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { DataState, Field, PageHeader } from "../components/PageParts";
import { StatusBadge } from "../components/StatusBadge";
import {
  apiGet,
  apiPatch,
  apiPost,
  errMsg,
  formatDate,
  formatMoney,
  fromMinorUnits,
  hasPermission,
  labelize,
  toMinorUnits,
  unwrapList,
  useAsync,
  type Payment,
  isSalonTenant,
} from "@/app/utils";

const STATUSES = ["UNPAID", "PENDING", "PAID", "FAILED", "EXPIRED", "PARTIALLY_REFUNDED", "REFUNDED"];

export default function Payments() {
  const { data, loading, error, reload } = useAsync(async () => unwrapList<Payment>(await apiGet("/tenant/payments")));
  const [status, setStatus] = useState("all");
  const [refunding, setRefunding] = useState<Payment | null>(null);
  const [verifying, setVerifying] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const salon = isSalonTenant();
  const canRefund = hasPermission("PAYMENT_REFUND") && !salon;
  const canVerify = salon ? hasPermission("PAYMENT_MANAGE") : hasPermission("ORDER_MANAGE");

  const verify = async (p: Payment) => {
    if (!salon && !p.order?.id) return;
    setVerifying(p.id);
    try {
      if (salon) {
        await apiPatch(`/tenant/payments/${p.id}`, { status: "PAID", method: p.method === "ONLINE" ? "ONLINE" : "CASH" });
      } else {
        await apiPatch(`/tenant/orders/${p.order!.id}/payment`, { status: "PAID" });
      }
      toast.success(salon ? "Payment recorded" : "Payment verified");
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setVerifying(null);
    }
  };

  const rows = useMemo(() => (data ?? []).filter((p) => status === "all" || p.status === status), [data, status]);

  return (
    <>
      <PageHeader title="Payments" />
      <div className="mb-4">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-52 bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {labelize(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Card className="overflow-hidden p-0">
        <DataState loading={loading} error={error} empty={!rows.length} emptyMessage="No payments." onRetry={reload}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableSerialHead />
                <TableHead>{isSalonTenant() ? "Appointment" : "Order"}</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Paid</TableHead>
                <TableHead>Proof</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p, i) => (
                <TableRow key={p.id}>
                  <TableSerialCell index={i} />
                  <TableCell className="font-medium">{p.order?.orderNumber ? `#${p.order.orderNumber}` : p.appointment?.appointmentNumber ? `#${p.appointment.appointmentNumber}` : "-"}</TableCell>
                  <TableCell>{labelize(p.method)}</TableCell>
                  <TableCell>
                    <StatusBadge status={p.status} />
                  </TableCell>
                  <TableCell className="text-right">{formatMoney(p.amount, p.currency)}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(p.paidAt)}</TableCell>
                  <TableCell>
                    {p.proofUrl ? (
                      <button type="button" onClick={() => setPreview(p.proofUrl!)} className="text-xs font-medium underline">
                        View
                      </button>
                    ) : (
                      "-"
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      {canVerify && !salon && p.method === "ONLINE" && p.status === "PENDING" && p.order?.id && (
                        <Button size="sm" disabled={verifying === p.id} onClick={() => void verify(p)}>
                          {verifying === p.id && <Loader2 className="animate-spin" />} Verify
                        </Button>
                      )}
                      {canVerify && salon && p.status !== "PAID" && p.status !== "REFUNDED" && (
                        <Button size="sm" disabled={verifying === p.id} onClick={() => void verify(p)}>
                          {verifying === p.id && <Loader2 className="animate-spin" />} Mark paid
                        </Button>
                      )}
                      {p.order?.id && (
                        <Button variant="ghost" size="sm" asChild>
                          <Link to={`/orders/${p.order.id}`}>Order</Link>
                        </Button>
                      )}
                      {canRefund && (p.status === "PAID" || p.status === "PARTIALLY_REFUNDED") && (
                        <Button variant="outline" size="sm" onClick={() => setRefunding(p)}>
                          <Undo2 /> Refund
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataState>
      </Card>
      <RefundDialog payment={refunding} onClose={() => setRefunding(null)} onDone={reload} />
      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Payment screenshot</DialogTitle>
          </DialogHeader>
          {preview && <img src={preview} alt="Payment screenshot" className="max-h-[70vh] w-full rounded-xl object-contain" />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function RefundDialog({ payment, onClose, onDone }: { payment: Payment | null; onClose: () => void; onDone: () => void }) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (payment) {
      setAmount(fromMinorUnits(payment.amount));
      setReason("");
    }
  }, [payment]);

  const save = async () => {
    if (!payment) return;
    if (!reason.trim() || !(Number(amount) > 0)) {
      toast.error("Amount and reason are required");
      return;
    }
    setSaving(true);
    try {
      await apiPost(`/tenant/payments/${payment.id}/refunds`, {
        amount: toMinorUnits(amount),
        reason: reason.trim(),
      });
      toast.success("Refund requested");
      onClose();
      onDone();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!payment} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Refund</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Amount (PKR)">
            <Input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Reason">
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="animate-spin" />} Refund
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
