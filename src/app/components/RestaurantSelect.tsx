import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { useRestaurants } from "./RestaurantContext";
import { isSalonTenant } from "@/app/utils";

export function RestaurantSelect({ className }: { className?: string }) {
  const { restaurants, selectedId, select, loading } = useRestaurants();

  return (
    <Select value={selectedId || undefined} onValueChange={select} disabled={loading || !restaurants.length}>
      <SelectTrigger className={className ?? "w-56 bg-card"} size="default">
        <SelectValue placeholder={loading ? "Loading..." : isSalonTenant() ? "No salons" : "No brands"} />
      </SelectTrigger>
      <SelectContent>
        {restaurants.map((r) => (
          <SelectItem key={r.id} value={r.id}>
            {r.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
