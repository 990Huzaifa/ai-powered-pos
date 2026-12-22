import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableSerialCell, TableSerialHead } from "../components/ui/table";
import { DataState, PageHeader } from "../components/PageParts";
import { StatusBadge } from "../components/StatusBadge";
import { useRestaurants } from "../components/RestaurantContext";
import { apiGet, apiPatch, errMsg, formatDate, formatMoney, unwrapList, useAsync } from "@/app/utils";
import { toast } from "sonner";

type Appointment = {
  id: string;
  appointmentNumber: string;
  status: string;
  startsAt: string;
  total: string;
  customer?: { displayName?: string };
  items?: { name: string; quantity?: number }[];
};

export default function Appointments() {
  const { selectedId } = useRestaurants();
  const { data, loading, error, reload } = useAsync(
    async () => unwrapList<Appointment>(await apiGet(`/tenant/appointments${selectedId ? `?salonId=${selectedId}` : ""}`)),
    [selectedId],
  );

  const setStatus = async (id: string, status: string) => {
    try {
      await apiPatch(`/tenant/appointments/${id}`, { status });
      toast.success("Appointment updated");
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <>
      <PageHeader title="Appointments" />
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
                  <TableCell>
                    {(row.items ?? [])
                      .map((item) => (item.quantity && item.quantity > 1 ? `${item.name} x${item.quantity}` : item.name))
                      .join(", ") || "-"}
                  </TableCell>
                  <TableCell>{formatDate(row.startsAt)}</TableCell>
                  <TableCell><StatusBadge status={row.status} /></TableCell>
                  <TableCell className="text-right">{formatMoney(row.total)}</TableCell>
                  <TableCell className="text-right">
                    {row.status !== "COMPLETED" && row.status !== "CANCELLED" && (
                      <Button size="sm" variant="outline" onClick={() => void setStatus(row.id, "COMPLETED")}>
                        Complete
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataState>
      </Card>
    </>
  );
}
