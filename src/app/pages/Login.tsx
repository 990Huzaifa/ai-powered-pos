import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router";
import { ChefHat, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Field } from "../components/PageParts";
import {
  APP_NAME,
  apiJson,
  errMsg,
  isAuthenticated,
  SELECTED_RESTAURANT_KEY,
  setAuthSession,
  type AuthBranch,
  type AuthTenant,
  type AuthUser,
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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  if (isAuthenticated()) return <Navigate to="/" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiJson<SignInResponse>("/tenant/auth/signin", {
        method: "POST",
        auth: false,
        json: { email: email.trim(), password, tenantCode: tenantCode.trim() },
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
      navigate("/", { replace: true });
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top_left,#2a2a2a_0%,#0a0a0a_45%,#000_100%)] p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-2xl bg-white p-8 shadow-2xl">
        <div className="flex items-center gap-2.5">
          <div className="flex size-10 items-center justify-center rounded-xl bg-black text-white">
            <ChefHat className="size-5" />
          </div>
          <span className="font-display text-xl font-bold tracking-tight">{APP_NAME}</span>
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Sign in</h1>
          <p className="text-sm text-muted-foreground">Use your tenant account.</p>
        </div>
        <Field label="Tenant code">
          <Input value={tenantCode} onChange={(e) => setTenantCode(e.target.value)} required autoFocus />
        </Field>
        <Field label="Email">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Password">
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading && <Loader2 className="animate-spin" />}
          Sign in
        </Button>
      </form>
    </div>
  );
}
