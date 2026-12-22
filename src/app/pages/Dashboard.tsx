import type { ReactNode } from "react";
import { Link } from "react-router";
import {
  CreditCard,
  MessageSquare,
  MonitorSmartphone,
  Receipt,
  Settings,
  Truck,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { Icon3D } from "../components/Icon3D";
import { ErrorState } from "../components/PageParts";
import { PlanLimitsCard } from "../components/PlanLimitsCard";
import { Card, CardContent } from "../components/ui/card";
import { Skeleton } from "../components/ui/skeleton";
import { useAuthSession } from "../components/useAuthSession";
import { apiGet, formatMoney, isSalonTenant, useAsync, type DashboardStats } from "@/app/utils";
import { cn } from "../components/ui/utils";

const num = (...values: unknown[]) => {
  for (const v of values) if (v !== undefined && v !== null && v !== "") return Number(v);
  return 0;
};

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good Morning";
  if (h < 18) return "Good Afternoon";
  return "Good Evening";
}

const metrics = [
  {
    key: "orders",
    label: "Orders today",
    icon: "/icons/icon-3d-orders.jpg",
    tone: "blue" as const,
    get: (s: DashboardStats) => num(s.ordersToday, s.todayOrders),
  },
  {
    key: "pending",
    label: "Pending orders",
    icon: "/icons/icon-3d-pending.jpg",
    tone: "orange" as const,
    get: (s: DashboardStats) => num(s.pendingOrders, s.ordersPending, s.pending),
  },
  {
    key: "revenue",
    label: "Revenue today",
    icon: "/icons/icon-3d-revenue.jpg",
    tone: "green" as const,
    get: (s: DashboardStats) =>
      formatMoney(String(s.revenueToday ?? s.todayRevenue ?? s.revenue ?? 0)),
  },
  {
    key: "customers",
    label: "Customers",
    icon: "/icons/icon-3d-customers.jpg",
    tone: "purple" as const,
    get: (s: DashboardStats) => num(s.customers, s.customersTotal, s.totalCustomers),
  },
];

const ops = [
  {
    label: "Menu items",
    icon: "/icons/icon-3d-menu.jpg",
    tone: "red" as const,
    get: (s: DashboardStats) => num(s.menuItems, s.menuItemsActive, s.totalMenuItems),
  },
  {
    label: "Open chats",
    icon: "/icons/icon-3d-chat.jpg",
    tone: "teal" as const,
    get: (s: DashboardStats) => num(s.openConversations, s.openChats),
  },
];

const quickActions = [
  { to: "/pos", label: "Open POS", icon: MonitorSmartphone, img: "/icons/icon-3d-pos.jpg", tone: "teal" as const },
  { to: "/orders", label: "Orders", icon: Receipt, img: "/icons/icon-3d-orders.jpg", tone: "blue" as const },
  { to: "/menu", label: "Menu", icon: UtensilsCrossed, img: "/icons/icon-3d-menu.jpg", tone: "red" as const },
  { to: "/customers", label: "Customers", icon: Users, img: "/icons/icon-3d-customers.jpg", tone: "purple" as const },
  { to: "/delivery", label: "Delivery", icon: Truck, img: "/icons/icon-3d-delivery.jpg", tone: "blue" as const },
  { to: "/payments", label: "Payments", icon: CreditCard, img: "/icons/icon-3d-revenue.jpg", tone: "green" as const },
  { to: "/inbox", label: "Inbox", icon: MessageSquare, img: "/icons/icon-3d-chat.jpg", tone: "teal" as const },
  { to: "/settings", label: "Settings", icon: Settings, tone: "slate" as const },
];

export default function Dashboard() {
  const session = useAuthSession();
  const { data, loading, error, reload } = useAsync(() =>
    apiGet<DashboardStats>("/tenant/dashboard/stats"),
  );
  const s = data ?? {};
  const salon = isSalonTenant();
  const firstName =
    session?.user?.fullName?.split(" ")[0] ||
    session?.user?.email?.split("@")[0] ||
    "there";

  if (error) {
    return (
      <>
        <h1 className="font-display text-2xl font-bold tracking-tight">Dashboard</h1>
        <div className="mt-4">
          <ErrorState message={error} onRetry={reload} />
        </div>
      </>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
            {greeting()}, {firstName}!
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {salon
              ? "Here's what's happening across your salons today."
              : "Here's what's happening across your brands today."}
          </p>
        </div>
        <div className="rounded-full border border-black/5 bg-white px-4 py-2 text-sm text-muted-foreground shadow-sm">
          {new Date().toLocaleDateString(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((m) => (
          <MetricCard
            key={m.key}
            label={
              salon && m.key === "orders"
                ? "Appointments today"
                : salon && m.key === "pending"
                  ? "Pending appointments"
                  : m.label
            }
            value={m.get(s)}
            icon={m.icon}
            tone={m.tone}
            loading={loading}
          />
        ))}
      </div>

      <PlanLimitsCard compact />

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card className="rounded-3xl border-black/5 shadow-sm">
          <CardContent className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold">Operations</h2>
                <p className="text-sm text-muted-foreground">{salon ? "Live salon snapshot" : "Live brand snapshot"}</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {ops.map((item) => (
                <MetricCard
                  key={item.label}
                  label={salon && item.label === "Menu items" ? "Services" : item.label}
                  value={item.get(s)}
                  icon={salon && item.label === "Menu items" ? "/icons/icon-3d-salon-services.jpg" : item.icon}
                  tone={item.tone}
                  loading={loading}
                  compact
                />
              ))}
              <div className="rounded-2xl border border-dashed border-black/10 bg-slate-50/80 p-4 sm:col-span-2">
                <p className="text-sm font-medium text-foreground">Today&apos;s focus</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {salon
                    ? "Keep pending appointments moving, complete walk-in services from POS, and watch open WhatsApp chats."
                    : "Keep pending orders moving and watch open WhatsApp chats for handovers."}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-black/5 shadow-sm">
          <CardContent className="p-5">
            <h2 className="font-display text-lg font-semibold">Quick actions</h2>
            <p className="mb-4 text-sm text-muted-foreground">Jump into daily work</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
              {quickActions
                .filter((action) => (salon ? action.to !== "/delivery" : true))
                .map((action) => {
                const item =
                  salon && action.to === "/orders"
                    ? { ...action, to: "/appointments", label: "Appointments" }
                    : salon && action.to === "/menu"
                      ? { ...action, to: "/services", label: "Services", img: "/icons/icon-3d-salon-services.jpg" }
                      : action;
                const Lucide = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="group flex flex-col items-center gap-2 rounded-2xl border border-black/5 bg-white p-3 text-center shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    {item.img ? (
                      <Icon3D src={item.img} alt={item.label} tone={item.tone} size="sm" />
                    ) : (
                      <span className="flex size-10 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 shadow-sm">
                        <Lucide className="size-4" />
                      </span>
                    )}
                    <span className="text-xs font-medium text-slate-700 group-hover:text-foreground">
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  icon,
  tone,
  loading,
  compact,
}: {
  label: string;
  value: ReactNode;
  icon: string;
  tone: "blue" | "orange" | "green" | "purple" | "red" | "teal" | "slate";
  loading?: boolean;
  compact?: boolean;
}) {
  return (
    <Card
      className={cn(
        "rounded-3xl border-black/5 shadow-sm",
        compact && "border-0 bg-slate-50/90 shadow-none",
      )}
    >
      <CardContent className={cn("flex items-start justify-between gap-3", compact ? "p-4" : "p-5")}>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-20" />
          ) : (
            <p className="font-display mt-1 truncate text-3xl font-bold tracking-tight text-foreground">
              {value}
            </p>
          )}
        </div>
        <Icon3D src={icon} alt={label} tone={tone} size={compact ? "sm" : "md"} />
      </CardContent>
    </Card>
  );
}
