import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import {
  Building2,
  ChefHat,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  MessageCircle,
  MessageSquare,
  MonitorSmartphone,
  Receipt,
  Scissors,
  Search,
  Settings,
  Store,
  Truck,
  UserCog,
  Users,
  UtensilsCrossed,
  Landmark,
  X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  APP_NAME,
  clearAuthSession,
  connectInboxChannel,
  disconnectInboxPusher,
  INBOX_MESSAGE_EVENT,
  playNotifySound,
  unlockNotifySound,
  isSalonTenant,
  hasFbrModule,
  hasPermission,
  type InboxRealtimePayload,
} from "@/app/utils";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { BranchSelect } from "./BranchSelect";
import { Icon3D } from "./Icon3D";
import { LimitsProvider } from "./LimitsContext";
import { RestaurantProvider } from "./RestaurantContext";
import { RestaurantSelect } from "./RestaurantSelect";
import { useAuthSession } from "./useAuthSession";
import { cn } from "./ui/utils";

type Tone = "blue" | "orange" | "green" | "purple" | "red" | "teal" | "slate";

type NavItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  img?: string;
  tone: Tone;
};

const restaurantNav: NavItem[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true, img: "/icons/icon-3d-orders.jpg", tone: "blue" },
  { to: "/pos", label: "POS", icon: MonitorSmartphone, img: "/icons/icon-3d-pos.jpg", tone: "teal" },
  { to: "/orders", label: "Orders", icon: Receipt, img: "/icons/icon-3d-orders.jpg", tone: "blue" },
  { to: "/menu", label: "Menu", icon: UtensilsCrossed, img: "/icons/icon-3d-menu.jpg", tone: "red" },
  { to: "/customers", label: "Customers", icon: Users, img: "/icons/icon-3d-customers.jpg", tone: "purple" },
  { to: "/staff", label: "Staff", icon: UserCog, img: "/icons/icon-3d-staff.jpg", tone: "orange" },
  { to: "/delivery", label: "Delivery", icon: Truck, img: "/icons/icon-3d-delivery.jpg", tone: "blue" },
  { to: "/payments", label: "Payments", icon: CreditCard, img: "/icons/icon-3d-revenue.jpg", tone: "green" },
  { to: "/inbox", label: "Inbox", icon: MessageSquare, img: "/icons/icon-3d-chat.jpg", tone: "blue" },
  { to: "/whatsapp", label: "WhatsApp", icon: MessageCircle, img: "/icons/icon-3d-chat.jpg", tone: "teal" },
  { to: "/brands", label: "Brands", icon: Store, img: "/icons/icon-3d-menu.jpg", tone: "orange" },
  { to: "/branches", label: "Branches", icon: Building2, img: "/icons/icon-3d-delivery.jpg", tone: "slate" },
  { to: "/settings", label: "Settings", icon: Settings, tone: "slate" },
];

const restaurantNavWithFbr: NavItem[] = [
  ...restaurantNav.slice(0, -1),
  { to: "/fbr", label: "FBR", icon: Landmark, tone: "green" },
  restaurantNav[restaurantNav.length - 1],
];

const salonNav: NavItem[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true, img: "/icons/icon-3d-orders.jpg", tone: "blue" },
  { to: "/pos", label: "POS", icon: MonitorSmartphone, img: "/icons/icon-3d-pos.jpg", tone: "teal" },
  { to: "/appointments", label: "Appointments", icon: Receipt, img: "/icons/icon-3d-orders.jpg", tone: "blue" },
  { to: "/services", label: "Services", icon: Scissors, img: "/icons/icon-3d-salon-services.jpg", tone: "red" },
  { to: "/customers", label: "Customers", icon: Users, img: "/icons/icon-3d-customers.jpg", tone: "purple" },
  { to: "/staff", label: "Staff", icon: UserCog, img: "/icons/icon-3d-staff.jpg", tone: "orange" },
  { to: "/payments", label: "Payments", icon: CreditCard, img: "/icons/icon-3d-revenue.jpg", tone: "green" },
  { to: "/inbox", label: "Inbox", icon: MessageSquare, img: "/icons/icon-3d-chat.jpg", tone: "blue" },
  { to: "/whatsapp", label: "WhatsApp", icon: MessageCircle, img: "/icons/icon-3d-chat.jpg", tone: "teal" },
  { to: "/branches", label: "Branches", icon: Building2, img: "/icons/icon-3d-delivery.jpg", tone: "slate" },
  { to: "/settings", label: "Settings", icon: Settings, tone: "slate" },
];

const COLLAPSE_KEY = "pos-sidebar-collapsed";

function NavGlyph({
  item,
  active,
  collapsed,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
}) {
  if (item.img) {
    return (
      <Icon3D
        src={item.img}
        alt={item.label}
        tone={item.tone}
        size="sm"
        className={cn(
          "!size-9 !rounded-xl shadow-sm transition-transform",
          collapsed && "scale-95",
          active && "ring-2 ring-white/40",
        )}
      />
    );
  }

  const Icon = item.icon;
  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-100 to-slate-200 shadow-sm",
        active && "ring-2 ring-white/40",
      )}
    >
      <Icon className="size-4 text-slate-600" strokeWidth={1.75} />
    </span>
  );
}

export function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [unread, setUnread] = useState(0);
  const session = useAuthSession();
  const name = session?.user?.fullName || session?.user?.email || "User";
  const nav = isSalonTenant()
    ? salonNav
    : hasFbrModule() && hasPermission("FBR_READ")
      ? restaurantNavWithFbr
      : restaurantNav;

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  useEffect(() => {
    if (location.pathname.startsWith("/inbox")) setUnread(0);
  }, [location.pathname]);

  useEffect(() => {
    const unlock = () => unlockNotifySound();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => {
    const tenantId = session?.tenant?.id;
    if (!tenantId) {
      disconnectInboxPusher();
      return;
    }

    const channel = connectInboxChannel(tenantId);
    const onMessage = (payload: InboxRealtimePayload) => {
      window.dispatchEvent(new CustomEvent(INBOX_MESSAGE_EVENT, { detail: payload }));
      if (payload.direction !== "INBOUND") return;
      if (!window.location.pathname.startsWith("/inbox")) {
        setUnread((count) => count + 1);
      }
      void playNotifySound();
      toast(payload.customerName || "Customer", {
        description: payload.preview || "New message",
        action: {
          label: "Open",
          onClick: () => navigate("/inbox"),
        },
      });
    };

    channel?.bind("inbox.message", onMessage);
    return () => {
      channel?.unbind("inbox.message", onMessage);
      disconnectInboxPusher();
    };
  }, [navigate, session?.tenant?.id]);

  const logout = () => {
    disconnectInboxPusher();
    clearAuthSession();
    toast.success("Signed out");
    navigate("/login", { replace: true });
  };

  return (
    <RestaurantProvider>
      <LimitsProvider>
      <div className="flex h-screen overflow-hidden bg-[#f3f4f6]">
        {mobileOpen && (
          <div className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={() => setMobileOpen(false)} />
        )}

        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-40 m-0 flex flex-col border-r border-black/5 bg-white",
            "transition-[width,transform] duration-200 ease-out",
            "md:relative md:m-3 md:h-[calc(100%-1.5rem)] md:translate-x-0 md:rounded-3xl md:border md:shadow-sm",
            mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
            collapsed ? "w-[4.75rem] md:w-[4.75rem]" : "w-[17.5rem] md:w-[17.5rem]",
          )}
        >
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className={cn(
              "absolute top-5 -right-3 z-50 hidden size-6 items-center justify-center rounded-full",
              "border border-black/10 bg-white text-slate-600 shadow-md",
              "hover:bg-slate-50 hover:text-slate-900 md:flex",
            )}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand" : "Collapse"}
          >
            {collapsed ? <ChevronRight className="size-3.5" /> : <ChevronLeft className="size-3.5" />}
          </button>

          <div
            className={cn(
              "flex h-16 shrink-0 items-center",
              collapsed ? "justify-center px-2" : "justify-between gap-2 px-4",
            )}
          >
            <div className={cn("flex min-w-0 items-center", collapsed ? "justify-center" : "gap-2.5")}>
              <div className="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-800 to-black text-white shadow-md">
                <ChefHat className="size-4" />
              </div>
              {!collapsed && (
                <span className="truncate font-display text-lg font-bold tracking-tight text-foreground">
                  {APP_NAME}
                </span>
              )}
            </div>
            <button
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 md:hidden"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
            >
              <X className="size-5" />
            </button>
          </div>

          <nav className={cn("flex-1 space-y-0.5 overflow-y-auto pb-3", collapsed ? "px-2" : "px-3")}>
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={collapsed ? item.label : undefined}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    "group flex items-center rounded-xl text-sm transition-colors",
                    collapsed ? "justify-center px-1 py-1.5" : "gap-3 px-2.5 py-2",
                    isActive
                      ? "bg-black font-medium text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <NavGlyph item={item} active={isActive} collapsed={collapsed} />
                    {!collapsed && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
                    {!collapsed && item.to === "/inbox" && unread > 0 && (
                      <span
                        className={cn(
                          "ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                          isActive ? "bg-white/20 text-white" : "bg-black text-white",
                        )}
                      >
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className={cn("border-t border-black/5", collapsed ? "px-1.5 py-3" : "px-3 py-3")}>
            <p
              className={cn(
                "text-center text-muted-foreground",
                collapsed ? "text-[10px] leading-tight" : "text-xs",
              )}
              title="Powered by Knowhere Systems"
            >
              {collapsed ? "Knowhere" : "Powered by Knowhere Systems"}
            </p>
          </div>
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="flex h-16 shrink-0 items-center gap-3 px-4 md:px-6">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <MenuIcon />
            </Button>
            <div className="relative hidden min-w-0 flex-1 md:block md:max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-10 rounded-full border-neutral-300 bg-white pl-9 shadow-sm"
                placeholder="Search anything..."
              />
            </div>
            <div className="ml-auto flex flex-wrap items-center justify-end gap-2 md:gap-3">
              <BranchSelect />
              <RestaurantSelect />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex max-w-[12rem] items-center gap-2 rounded-full border border-black/5 bg-white py-1 pr-2.5 pl-1 text-left shadow-sm hover:bg-slate-50"
                    aria-label="Account"
                    title={name}
                  >
                    <Avatar className="size-9">
                      <AvatarFallback className="bg-slate-900 text-xs font-semibold text-white">
                        {name.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="hidden min-w-0 sm:block">
                      <p className="truncate text-sm font-medium text-foreground">{name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {session?.user?.role?.name ?? session?.tenant?.name}
                      </p>
                    </div>
                    <ChevronDown className="hidden size-3.5 shrink-0 text-slate-500 sm:block" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="truncate">{session?.user?.email}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate("/settings")}>
                    <Settings /> Settings
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={logout}>
                    <LogOut /> Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>
          <main className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-6 md:px-6">
            <Outlet />
          </main>
        </div>
      </div>
      </LimitsProvider>
    </RestaurantProvider>
  );
}
