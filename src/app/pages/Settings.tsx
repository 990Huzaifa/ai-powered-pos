import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { DataState, PageHeader } from "../components/PageParts";
import { PlanLimitsCard } from "../components/PlanLimitsCard";
import {
  apiGet,
  formatDate,
  getAuthSession,
  useAsync,
  type AuthBranch,
  type AuthTenant,
  type AuthUser,
  type TenantMaster,
} from "@/app/utils";

type Me = {
  user?: AuthUser;
  tenant?: AuthTenant;
  branches?: AuthBranch[];
  activeBranch?: AuthBranch | null;
} & Partial<AuthUser>;

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex justify-between gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right">{value || "-"}</span>
    </div>
  );
}

export default function Settings() {
  const session = getAuthSession();
  const { data, loading, error, reload } = useAsync(() => apiGet<Me>("/tenant/me"));
  const masterQuery = useAsync(() => apiGet<TenantMaster>("/tenant/master"));

  const user = (data?.user ?? (data?.email ? (data as AuthUser) : undefined)) ?? session?.user;
  const master = masterQuery.data ?? session?.master ?? null;
  const tenant = (master?.tenant ?? data?.tenant ?? session?.tenant) as AuthTenant | undefined;
  const activeBranch = data?.activeBranch ?? session?.activeBranch;
  const permissions = user?.role?.permissions ?? session?.user?.role?.permissions ?? [];

  return (
    <>
      <PageHeader title="Settings" />
      <DataState loading={loading} error={error} empty={false} onRetry={reload}>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Profile</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Row label="Name" value={user?.fullName} />
              <Row label="Email" value={user?.email} />
              <Row label="Role" value={user?.role?.name} />
              <Row label="Signed in" value={formatDate(session?.signedInAt)} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Tenant</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Row label="Name" value={master?.profile?.displayName || tenant?.name} />
              <Row label="Code" value={tenant?.code} />
              <Row label="Industry" value={tenant?.industryType} />
              <Row label="Email" value={tenant?.email} />
              <Row label="Phone" value={master?.profile?.phone} />
              <Row label="Address" value={master?.profile?.address} />
              <Row label="Timezone" value={master?.settings?.timezone} />
              <Row label="Currency" value={master?.settings?.currency} />
              <Row
                label="Active branch"
                value={
                  activeBranch
                    ? `${activeBranch.name}${activeBranch.restaurantName ? ` · ${activeBranch.restaurantName}` : ""}`
                    : null
                }
              />
            </CardContent>
          </Card>
          <div className="lg:col-span-2">
            <PlanLimitsCard />
          </div>
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Permissions</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-1.5">
              {permissions.length ? (
                permissions.map((p) => (
                  <Badge key={p.code} variant="outline">
                    {p.code}
                  </Badge>
                ))
              ) : (
                <span className="text-sm text-muted-foreground">None.</span>
              )}
            </CardContent>
          </Card>
        </div>
      </DataState>
    </>
  );
}
