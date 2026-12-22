import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { EmptyState, PageHeader } from "../components/PageParts";
import { useRestaurants } from "../components/RestaurantContext";
import { apiGet, apiPost, errMsg, formatMoney, getAuthSession, unwrapList, useAsync } from "@/app/utils";

type Service = { id: string; name: string; price: string; durationMinutes: number; active: boolean };

export default function SalonPos() {
  const { selectedId } = useRestaurants();
  const session = getAuthSession();
  const { data, loading, error } = useAsync(
    async () => unwrapList<Service>(await apiGet(`/tenant/services${selectedId ? `?salonId=${selectedId}` : ""}`)),
    [selectedId],
  );
  const [picked, setPicked] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const services = (data ?? []).filter((s) => s.active);
  const total = useMemo(
    () => services.filter((s) => picked.includes(s.id)).reduce((sum, s) => sum + Number(s.price), 0),
    [picked, services],
  );

  const toggle = (id: string) => {
    setPicked((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
  };

  const checkout = async () => {
    if (!selectedId || !session?.activeBranch?.id || !picked.length) return;
    setSaving(true);
    try {
      await apiPost("/tenant/appointments", {
        salonId: selectedId,
        branchId: session.activeBranch.id,
        serviceIds: picked,
        payNow: true,
      });
      toast.success("Appointment completed");
      setPicked([]);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title="POS" />
      {error && <p className="text-sm text-destructive">{error}</p>}
      {!loading && !services.length ? (
        <Card><EmptyState message="Add a service first." /></Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
          <div className="grid gap-3 sm:grid-cols-2">
            {services.map((service) => (
              <button
                key={service.id}
                type="button"
                onClick={() => toggle(service.id)}
                className={`rounded-2xl border p-4 text-left ${picked.includes(service.id) ? "border-black bg-black text-white" : "bg-white"}`}
              >
                <div className="font-medium">{service.name}</div>
                <div className="text-sm opacity-80">{service.durationMinutes} min · {formatMoney(service.price)}</div>
              </button>
            ))}
          </div>
          <Card className="h-fit p-4">
            <div className="mb-3 font-medium">Walk-in</div>
            <div className="mb-4 text-sm text-muted-foreground">{picked.length} service(s)</div>
            <div className="mb-4 text-lg font-semibold">{formatMoney(String(total))}</div>
            <Button className="w-full" disabled={!picked.length || saving} onClick={() => void checkout()}>
              Complete
            </Button>
          </Card>
        </div>
      )}
    </>
  );
}
