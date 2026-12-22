import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Switch } from "../components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { DataState, Field, PageHeader } from "../components/PageParts";
import { useRestaurants } from "../components/RestaurantContext";
import { apiGet, apiPost, apiPut, errMsg, formatDate, hasFbrModule, useAsync } from "@/app/utils";

type FbrSettings = {
  live: boolean;
  sellerNtnCnic?: string | null;
  sellerBusinessName?: string | null;
  sellerProvince?: string | null;
  sellerAddress?: string | null;
  strn?: string | null;
  environment: "SANDBOX" | "PRODUCTION";
  hasSandboxToken: boolean;
  hasProductionToken: boolean;
  sandboxScenarioId: string;
  taxMode: "RESTAURANT" | "ITEM";
  cashRate: string;
  cardRate: string;
  furtherTaxBps: number;
  pricesIncludeTax: boolean;
  defaultHsCode: string;
  defaultUom: string;
  defaultSaleType: string;
  defaultSroScheduleNo?: string | null;
  defaultSroItemSerialNo?: string | null;
  ready: boolean;
};

type FbrInvoiceRow = {
  id: string;
  orderNumber?: string;
  kind: string;
  status: string;
  fbrInvoiceNumber?: string | null;
  error?: string | null;
  createdAt: string;
};

const empty: FbrSettings = {
  live: false,
  environment: "SANDBOX",
  hasSandboxToken: false,
  hasProductionToken: false,
  sandboxScenarioId: "SN019",
  taxMode: "RESTAURANT",
  cashRate: "15%",
  cardRate: "5%",
  furtherTaxBps: 0,
  pricesIncludeTax: false,
  defaultHsCode: "9801.2000",
  defaultUom: "Numbers, pieces, units",
  defaultSaleType: "Services",
  ready: false,
};

export default function Fbr() {
  const { selectedId } = useRestaurants();
  if (!hasFbrModule()) {
    return (
      <>
        <PageHeader title="FBR" />
        <Card>
          <CardContent className="py-8 text-sm text-muted-foreground">FBR sales tax is not enabled.</CardContent>
        </Card>
      </>
    );
  }
  return <FbrInner restaurantId={selectedId} />;
}

function FbrInner({ restaurantId }: { restaurantId: string }) {
  const settingsQuery = useAsync(
    () => apiGet<FbrSettings>(`/tenant/fbr/settings?restaurantId=${restaurantId}`),
    [restaurantId],
    Boolean(restaurantId),
  );
  const invoicesQuery = useAsync(
    () => apiGet<FbrInvoiceRow[]>(`/tenant/fbr/invoices?restaurantId=${restaurantId}`),
    [restaurantId],
    Boolean(restaurantId),
  );
  const [form, setForm] = useState<FbrSettings>(empty);
  const [sandboxToken, setSandboxToken] = useState("");
  const [productionToken, setProductionToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [provinces, setProvinces] = useState<string[]>([
    "CAPITAL TERRITORY",
    "PUNJAB",
    "SINDH",
    "KHYBER PAKHTUNKHWA",
    "BALOCHISTAN",
  ]);

  useEffect(() => {
    if (settingsQuery.data) setForm({ ...empty, ...settingsQuery.data });
  }, [settingsQuery.data]);

  useEffect(() => {
    if (!restaurantId) return;
    void apiGet<Array<{ stateProvinceDesc?: string; stateprovinceDesc?: string }>>(
      `/tenant/fbr/reference/provinces?restaurantId=${restaurantId}`,
    )
      .then((rows) => {
        const names = rows
          .map((row) => row.stateProvinceDesc || row.stateprovinceDesc)
          .filter((name): name is string => Boolean(name));
        if (names.length) setProvinces(names);
      })
      .catch(() => undefined);
  }, [restaurantId]);

  const set = <K extends keyof FbrSettings>(key: K, value: FbrSettings[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const save = async () => {
    if (!restaurantId) return;
    setSaving(true);
    try {
      const saved = await apiPut<FbrSettings>("/tenant/fbr/settings", {
        restaurantId,
        live: form.live,
        sellerNtnCnic: form.sellerNtnCnic,
        sellerBusinessName: form.sellerBusinessName,
        sellerProvince: form.sellerProvince,
        sellerAddress: form.sellerAddress,
        strn: form.strn,
        environment: form.environment,
        sandboxScenarioId: form.sandboxScenarioId,
        taxMode: form.taxMode,
        cashRate: form.cashRate,
        cardRate: form.cardRate,
        furtherTaxBps: Number(form.furtherTaxBps) || 0,
        pricesIncludeTax: form.pricesIncludeTax,
        defaultHsCode: form.defaultHsCode,
        defaultUom: form.defaultUom,
        defaultSaleType: form.defaultSaleType,
        defaultSroScheduleNo: form.defaultSroScheduleNo,
        defaultSroItemSerialNo: form.defaultSroItemSerialNo,
        ...(sandboxToken.trim() ? { sandboxToken: sandboxToken.trim() } : {}),
        ...(productionToken.trim() ? { productionToken: productionToken.trim() } : {}),
      });
      setForm({ ...empty, ...saved });
      setSandboxToken("");
      setProductionToken("");
      toast.success("Saved");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const sandboxTest = async () => {
    if (!restaurantId) return;
    setTesting(true);
    try {
      await apiPost("/tenant/fbr/sandbox-test", { restaurantId });
      toast.success("Sandbox invoice posted");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setTesting(false);
    }
  };

  const retry = async (id: string) => {
    try {
      await apiPost(`/tenant/fbr/invoices/${id}/retry`, {});
      toast.success("Retried");
      invoicesQuery.reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <>
      <PageHeader title="FBR" actions={<Button onClick={() => void save()} disabled={saving || !restaurantId}>{saving ? <Loader2 className="animate-spin" /> : null}Save</Button>} />
      <DataState loading={settingsQuery.loading} error={settingsQuery.error} empty={!restaurantId} onRetry={settingsQuery.reload}>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Seller</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Field label="NTN / CNIC">
                <Input value={form.sellerNtnCnic ?? ""} onChange={(e) => set("sellerNtnCnic", e.target.value)} />
              </Field>
              <Field label="Business name">
                <Input value={form.sellerBusinessName ?? ""} onChange={(e) => set("sellerBusinessName", e.target.value)} />
              </Field>
              <Field label="Province">
                <Select value={form.sellerProvince || undefined} onValueChange={(v) => set("sellerProvince", v)}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {provinces.map((name) => (
                      <SelectItem key={name} value={name}>{name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Address">
                <Input value={form.sellerAddress ?? ""} onChange={(e) => set("sellerAddress", e.target.value)} />
              </Field>
              <Field label="STRN">
                <Input value={form.strn ?? ""} onChange={(e) => set("strn", e.target.value)} />
              </Field>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Connection</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={form.live} onCheckedChange={(v) => set("live", v)} /> Live posting
              </label>
              <Field label="Environment">
                <Select value={form.environment} onValueChange={(v) => set("environment", v as FbrSettings["environment"])}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SANDBOX">Sandbox</SelectItem>
                    <SelectItem value="PRODUCTION">Production</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label={form.hasSandboxToken ? "Sandbox token (saved)" : "Sandbox token"}>
                <Input type="password" value={sandboxToken} onChange={(e) => setSandboxToken(e.target.value)} />
              </Field>
              <Field label={form.hasProductionToken ? "Production token (saved)" : "Production token"}>
                <Input type="password" value={productionToken} onChange={(e) => setProductionToken(e.target.value)} />
              </Field>
              <Field label="Sandbox scenario">
                <Input value={form.sandboxScenarioId} onChange={(e) => set("sandboxScenarioId", e.target.value)} />
              </Field>
              <Button variant="outline" onClick={() => void sandboxTest()} disabled={testing}>
                {testing ? <Loader2 className="animate-spin" /> : null} Test sandbox
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Tax</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Cash rate">
                  <Input value={form.cashRate} onChange={(e) => set("cashRate", e.target.value)} />
                </Field>
                <Field label="Card / online rate">
                  <Input value={form.cardRate} onChange={(e) => set("cardRate", e.target.value)} />
                </Field>
              </div>
              <Field label="HS code">
                <Input value={form.defaultHsCode} onChange={(e) => set("defaultHsCode", e.target.value)} />
              </Field>
              <Field label="UoM">
                <Input value={form.defaultUom} onChange={(e) => set("defaultUom", e.target.value)} />
              </Field>
              <Field label="Sale type">
                <Input value={form.defaultSaleType} onChange={(e) => set("defaultSaleType", e.target.value)} />
              </Field>
              <Field label="SRO schedule">
                <Input value={form.defaultSroScheduleNo ?? ""} onChange={(e) => set("defaultSroScheduleNo", e.target.value)} />
              </Field>
              <Field label="SRO serial">
                <Input value={form.defaultSroItemSerialNo ?? ""} onChange={(e) => set("defaultSroItemSerialNo", e.target.value)} />
              </Field>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={form.pricesIncludeTax} onCheckedChange={(v) => set("pricesIncludeTax", v)} /> Prices include tax
              </label>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Invoices</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>FBR no.</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(invoicesQuery.data ?? []).map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <div>{row.orderNumber || "-"}</div>
                        <div className="text-xs text-muted-foreground">{formatDate(row.createdAt)}</div>
                      </TableCell>
                      <TableCell>{row.status}</TableCell>
                      <TableCell className="max-w-[10rem] truncate">{row.fbrInvoiceNumber || row.error || "-"}</TableCell>
                      <TableCell>
                        {row.status !== "POSTED" ? (
                          <Button size="sm" variant="outline" onClick={() => void retry(row.id)}>Retry</Button>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </DataState>
    </>
  );
}
