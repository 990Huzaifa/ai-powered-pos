import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { RefreshCw, Search } from "lucide-react";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableSerialCell, TableSerialHead } from "../components/ui/table";
import { Badge } from "../components/ui/badge";
import { DataState, PageHeader } from "../components/PageParts";
import { StatusBadge } from "../components/StatusBadge";
import { useRestaurants } from "../components/RestaurantContext";
import {
  apiGet,
  channelLabel,
  displayStatus,
  formatDate,
  formatMoney,
  fulfillmentLabel,
  ORDER_STATUSES,
  paymentMethodLabel,
  unwrapList,
  useAsync,
  type Order,
} from "@/app/utils";

export { ORDER_STATUSES };

export default function Orders() {
  const navigate = useNavigate();
  const { selectedId } = useRestaurants();
  const [status, setStatus] = useState("all");
  const [channel, setChannel] = useState("all");
  const [fulfillment, setFulfillment] = useState("all");
  const [payment, setPayment] = useState("all");
  const [search, setSearch] = useState("");

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedId) params.set("restaurantId", selectedId);
    if (status !== "all") params.set("status", status);
    if (channel !== "all") params.set("channel", channel);
    if (fulfillment !== "all") params.set("fulfillmentType", fulfillment);
    if (payment !== "all") params.set("paymentMethod", payment);
    if (search.trim()) params.set("q", search.trim());
    const qs = params.toString();
    return qs ? `/tenant/orders?${qs}` : "/tenant/orders";
  }, [selectedId, status, channel, fulfillment, payment, search]);

  const { data, loading, error, reload } = useAsync(
    async () => unwrapList<Order>(await apiGet(query)),
    [query],
  );

  return (
    <>
      <PageHeader
        title="Orders"
        actions={
          <Button variant="outline" size="icon" onClick={reload} aria-label="Refresh">
            <RefreshCw />
          </Button>
        }
      >
        Track POS & WhatsApp orders by pickup/delivery and payment.
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative w-64">
          <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
          <Input
            className="bg-card pl-8"
            placeholder="Search order / customer"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-48 bg-card">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {ORDER_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {displayStatus(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={channel} onValueChange={setChannel}>
          <SelectTrigger className="w-44 bg-card">
            <SelectValue placeholder="Channel" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All channels</SelectItem>
            <SelectItem value="POS">Offline / POS</SelectItem>
            <SelectItem value="WHATSAPP">Online / WhatsApp</SelectItem>
          </SelectContent>
        </Select>
        <Select value={fulfillment} onValueChange={setFulfillment}>
          <SelectTrigger className="w-40 bg-card">
            <SelectValue placeholder="Fulfillment" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            <SelectItem value="SERVING">Serving</SelectItem>
            <SelectItem value="PICKUP">Pickup</SelectItem>
            <SelectItem value="DELIVERY">Delivery</SelectItem>
          </SelectContent>
        </Select>
        <Select value={payment} onValueChange={setPayment}>
          <SelectTrigger className="w-36 bg-card">
            <SelectValue placeholder="Payment" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All payments</SelectItem>
            <SelectItem value="COD">Cash</SelectItem>
            <SelectItem value="ONLINE">Online</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Card className="overflow-hidden p-0">
        <DataState loading={loading} error={error} empty={!data?.length} emptyMessage="No orders." onRetry={reload}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableSerialHead />
                <TableHead>Order</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Placed</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data ?? []).map((o, i) => (
                <TableRow key={o.id} className="cursor-pointer" onClick={() => navigate(`/orders/${o.id}`)}>
                  <TableSerialCell index={i} />
                  <TableCell className="font-medium">#{o.orderNumber}</TableCell>
                  <TableCell>{o.branch?.name || "-"}</TableCell>
                  <TableCell>{o.customer?.displayName || o.customer?.phone || "-"}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{channelLabel(o.channel)}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{fulfillmentLabel(o.fulfillmentType)}</Badge>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={displayStatus(o.status, o.fulfillmentType)} />
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <div className="text-xs text-muted-foreground">{paymentMethodLabel(o.paymentMethod)}</div>
                      <StatusBadge status={o.paymentStatus} />
                    </div>
                  </TableCell>
                  <TableCell className="text-right">{formatMoney(o.total, o.currency)}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(o.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataState>
      </Card>
    </>
  );
}
