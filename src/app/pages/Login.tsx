import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router";
import { ChefHat, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Field } from "../components/PageParts";
import {
  APP_NAME,
  apiGet,
  apiJson,
  errMsg,
  getAuthSession,
  isAuthenticated,
  SELECTED_RESTAURANT_KEY,
  setAuthSession,
  type AuthBranch,
  type AuthTenant,
  type AuthUser,
  type TenantLimits,
  type TenantMaster,
} from "@/app/utils";

type SignInResponse = {
  access_token: string;
  user: AuthUser;
  tenant: AuthTenant;
  branches?: AuthBranch[];
  activeBranch?: AuthBranch | null;
};

export default function Login() {
  const navigate = useNavigate();
  const [tenantCode, setTenantCode] = useState("");
  const [showTenantCode, setShowTenantCode] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  if (isAuthenticated()) return <Navigate to="/" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiJson<SignInResponse>("/tenant/auth/signin", {
        method: "POST",
        auth: false,
        json: {
          email: email.trim(),
          password,
          ...(tenantCode.trim() ? { tenantCode: tenantCode.trim() } : {}),
        },
      });
      const activeBranch = res.activeBranch ?? null;
      setAuthSession({
        accessToken: res.access_token,
        user: res.user,
        tenant: res.tenant,
        branches: res.branches ?? [],
        activeBranch,
        signedInAt: new Date().toISOString(),
      });
      if (activeBranch?.restaurantId) {
        localStorage.setItem(SELECTED_RESTAURANT_KEY, activeBranch.restaurantId);
      }
      const current = getAuthSession();
      if (current) {
        let limits = current.limits ?? null;
        let master = current.master ?? null;
        try {
          limits = await apiGet<TenantLimits>("/tenant/limits");
        } catch {
          // session stays valid if limits fail
        }
        try {
          master = await apiGet<TenantMaster>("/tenant/master");
        } catch {
          // session stays valid if master data fails
        }
        setAuthSession({
          ...current,
          limits,
          master,
          tenant: master?.tenant ? { ...current.tenant, ...master.tenant } : current.tenant,
        });
      }
      navigate("/", { replace: true });
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top_left,#2a2a2a_0%,#0a0a0a_45%,#000_100%)] p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-2xl border border-white/10 bg-white p-8 shadow-2xl">
        <div className="flex items-center gap-2.5">
          <div className="flex size-10 items-center justify-center rounded-xl bg-black text-white">
            <ChefHat className="size-5" />
          </div>
          <span className="font-display text-xl font-bold tracking-tight">{APP_NAME}</span>
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Sign in</h1>
          <p className="text-sm text-neutral-500">Use your tenant account.</p>
        </div>
        <Field label="Email">
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
            autoComplete="email"
            placeholder="you@company.com"
            className="h-11"
          />
        </Field>
        <Field label="Password">
          <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              placeholder="Enter password"
              className="h-11 pr-11"
            />
            <button
              type="button"
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-neutral-500 hover:text-neutral-900"
              onClick={() => setShowPassword((open) => !open)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </Field>
        {showTenantCode ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Tenant code</span>
              <button
                type="button"
                className="text-xs text-neutral-500 underline-offset-4 hover:text-neutral-900 hover:underline"
                onClick={() => {
                  setShowTenantCode(false);
                  setTenantCode("");
                }}
              >
                Hide
              </button>
            </div>
            <Input
              value={tenantCode}
              onChange={(e) => setTenantCode(e.target.value)}
              autoComplete="off"
              placeholder="Optional"
              className="h-11"
            />
          </div>
        ) : (
          <button
            type="button"
            className="text-left text-sm font-medium text-neutral-700 underline-offset-4 hover:text-black hover:underline"
            onClick={() => setShowTenantCode(true)}
          >
            Have a tenant code?
          </button>
        )}
        <Button type="submit" className="h-11 w-full" disabled={loading}>
          {loading && <Loader2 className="animate-spin" />}
          Sign in
        </Button>
      </form>
    </div>
  );
}
