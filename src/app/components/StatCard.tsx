import type { ReactNode } from "react";
import { Card, CardContent } from "./ui/card";
import { Skeleton } from "./ui/skeleton";

export function StatCard({
  label,
  value,
  icon,
  loading,
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  loading?: boolean;
}) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3 p-5">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-24" />
          ) : (
            <p className="font-display mt-1 truncate text-3xl font-bold tracking-tight">{value}</p>
          )}
        </div>
        {icon && <div className="rounded-lg bg-primary p-2.5 text-primary-foreground [&_svg]:size-5">{icon}</div>}
      </CardContent>
    </Card>
  );
}
