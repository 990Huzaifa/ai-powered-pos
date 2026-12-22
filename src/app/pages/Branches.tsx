import { useMemo } from "react";
import { Link, useNavigate } from "react-router";
import { Pencil, Plus } from "lucide-react";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableSerialCell, TableSerialHead } from "../components/ui/table";
import { DataState, PageHeader } from "../components/PageParts";
import { StatusBadge } from "../components/StatusBadge";
import { useLimits } from "../components/LimitsContext";
import { useRestaurants } from "../components/RestaurantContext";
import { apiGet, isSalonTenant, unwrapList, useAsync, type Branch } from "@/app/utils";

export default function Branches() {
  const navigate = useNavigate();
  const { restaurants, selectedId, select } = useRestaurants();
  const { atLimit } = useLimits();
  const branchLimitReached = atLimit("BRANCHES");

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedId) params.set("restaurantId", selectedId);
    const qs = params.toString();
    return qs ? `/tenant/branches?${qs}` : "/tenant/branches";
  }, [selectedId]);

  const { data, loading, error, reload } = useAsync(
    async () => unwrapList<Branch>(await apiGet(query)),
    [query],
  );

  return (
    <>
      <PageHeader
        title="Branches"
        actions={
          <Button onClick={() => navigate("/branches/new")} disabled={!selectedId || branchLimitReached}>
            <Plus /> Add branch
          </Button>
        }
      >
        {branchLimitReached
          ? "Branch limit reached."
          : isSalonTenant()
            ? "Services and appointments are branch-wise."
            : "Shared menu per brand. Orders and WhatsApp are branch-wise."}
      </PageHeader>
      <div className="mb-4">
        <Select value={selectedId || undefined} onValueChange={select}>
          <SelectTrigger className="w-64 bg-card">
            <SelectValue placeholder={isSalonTenant() ? "Salon" : "Brand"} />
          </SelectTrigger>
          <SelectContent>
            {restaurants.map((r) => (
              <SelectItem key={r.id} value={r.id}>
                {r.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Card className="overflow-hidden p-0">
        <DataState
          loading={loading}
          error={error}
          empty={!data?.length}
          emptyMessage="No branches."
          onRetry={reload}
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableSerialHead />
                <TableHead>Name</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Address</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.map((b, i) => (
                <TableRow key={b.id}>
                  <TableSerialCell index={i} />
                  <TableCell className="font-medium">
                    {b.name}
                    {b.isDefault ? (
                      <span className="ml-2 text-xs text-muted-foreground">Default</span>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{b.code}</TableCell>
                  <TableCell>{b.address || "-"}</TableCell>
                  <TableCell>{b.contactPhone || "-"}</TableCell>
                  <TableCell>
                    <StatusBadge status={b.status ?? "ACTIVE"} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" asChild aria-label="Edit">
                      <Link to={`/branches/${b.id}`}>
                        <Pencil />
                      </Link>
                    </Button>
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
