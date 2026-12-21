import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { useLimits } from "./LimitsContext";

export function PlanLimitsCard({ compact = false }: { compact?: boolean }) {
  const { data, loading } = useLimits();
  const rows = data?.limits ?? [];

  return (
    <Card className={compact ? "rounded-3xl border-black/5 shadow-sm" : undefined}>
      <CardHeader className={compact ? "pb-2" : undefined}>
        <CardTitle>{data?.plan?.title ? `Plan · ${data.plan.title}` : "Plan limits"}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {loading && !rows.length ? (
          <p className="text-sm text-muted-foreground">Loading limits...</p>
        ) : rows.length ? (
          rows.map((row) => (
            <div key={row.key} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-muted-foreground">{row.label}</span>
              <span className="font-medium">
                {row.used === null ? row.allowed : `${row.used} / ${row.allowed}`}
              </span>
            </div>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">No plan limits.</p>
        )}
      </CardContent>
    </Card>
  );
}
