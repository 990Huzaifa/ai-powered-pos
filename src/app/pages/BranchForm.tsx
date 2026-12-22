import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Switch } from "../components/ui/switch";
import { DataState, Field, PageHeader } from "../components/PageParts";
import { useRestaurants } from "../components/RestaurantContext";
import {
  apiDelete,
  apiGet,
  apiPost,
  apiPut,
  apiUpload,
  errMsg,
  unwrapList,
  useAsync,
  type Branch,
  type BranchMenuImage,
  isSalonTenant,
} from "@/app/utils";

export default function BranchForm() {
  const { id } = useParams();
  const isNew = !id || id === "new";
  const navigate = useNavigate();
  const { selectedId } = useRestaurants();

  const loaded = useAsync(
    async () => (isNew ? null : apiGet<Branch>(`/tenant/branches/${id}`)),
    [id, isNew],
  );

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [address, setAddress] = useState("");
  const [contactPhone, setPhone] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountTitle, setAccountTitle] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [iban, setIban] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const branch = loaded.data;

  useEffect(() => {
    if (!branch) return;
    setName(branch.name ?? "");
    setCode(branch.code ?? "");
    setAddress(branch.address ?? "");
    setPhone(branch.contactPhone ?? "");
    setBankName(branch.bankName ?? "");
    setAccountTitle(branch.accountTitle ?? "");
    setAccountNumber(branch.accountNumber ?? "");
    setIban(branch.iban ?? "");
    setPaymentNote(branch.paymentNote ?? "");
    setActive((branch.status ?? "ACTIVE") === "ACTIVE");
  }, [branch]);

  const save = async () => {
    if (!name.trim() || !code.trim()) {
      toast.error("Name and code are required");
      return;
    }
    if (isNew && !selectedId) {
      toast.error("Select a brand first");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        code: code.trim(),
        address: address.trim(),
        contactPhone: contactPhone.trim() || null,
        bankName: bankName.trim() || null,
        accountTitle: accountTitle.trim() || null,
        accountNumber: accountNumber.trim() || null,
        iban: iban.trim() || null,
        paymentNote: paymentNote.trim() || null,
      };
      if (isNew) {
        await apiPost("/tenant/branches", { restaurantId: selectedId, ...payload });
      } else {
        await apiPut(`/tenant/branches/${id}`, {
          ...payload,
          status: active ? "ACTIVE" : "SUSPENDED",
        });
      }
      toast.success("Saved");
      navigate("/branches");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title={isNew ? "New branch" : "Edit branch"}
        actions={
          <Button variant="outline" asChild>
            <Link to="/branches">
              <ArrowLeft /> Back
            </Link>
          </Button>
        }
      />

      <DataState
        loading={!isNew && loaded.loading}
        error={loaded.error}
        empty={!isNew && !loaded.loading && !branch}
        emptyMessage="Branch not found."
        onRetry={loaded.reload}
      >
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Branch</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Field label="Name">
                <Input value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label="Code">
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="MAIN"
                  disabled={!!branch?.isDefault}
                />
              </Field>
              <Field label="Address">
                <Input value={address} onChange={(e) => setAddress(e.target.value)} />
              </Field>
              <Field label="Phone">
                <Input value={contactPhone} onChange={(e) => setPhone(e.target.value)} />
              </Field>
              {!isNew && !branch?.isDefault ? (
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={active} onCheckedChange={setActive} /> Active
                </label>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Online payment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Field label="Bank name">
                <Input value={bankName} onChange={(e) => setBankName(e.target.value)} />
              </Field>
              <Field label="Account title">
                <Input value={accountTitle} onChange={(e) => setAccountTitle(e.target.value)} />
              </Field>
              <Field label="Account number">
                <Input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} />
              </Field>
              <Field label="IBAN">
                <Input value={iban} onChange={(e) => setIban(e.target.value)} />
              </Field>
              <Field label="Payment note">
                <Input
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="Optional note sent with bank details"
                />
              </Field>
            </CardContent>
          </Card>
        </div>

        {!isNew && id && !isSalonTenant() ? (
          <Card className="mt-4">
            <CardContent className="pt-6">
              <BranchMenuImages branchId={id} />
            </CardContent>
          </Card>
        ) : null}

        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" asChild>
            <Link to="/branches">Cancel</Link>
          </Button>
          <Button onClick={() => void save()} disabled={saving}>
            {saving && <Loader2 className="animate-spin" />} Save
          </Button>
        </div>
      </DataState>
    </>
  );
}

function BranchMenuImages({ branchId }: { branchId: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState<BranchMenuImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const rows = unwrapList<BranchMenuImage>(
        await apiGet(`/tenant/branches/${branchId}/menu-images`),
      );
      setImages(rows);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [branchId]);

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      await apiUpload(`/tenant/branches/${branchId}/menu-images`, form);
      toast.success("Menu image uploaded");
      await load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const onDelete = async (imageId: string) => {
    try {
      await apiDelete(`/tenant/branches/${branchId}/menu-images/${imageId}`);
      toast.success("Removed");
      setImages((prev) => prev.filter((img) => img.id !== imageId));
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">WhatsApp menu images</p>
          <p className="text-xs text-muted-foreground">
            Sent automatically when a customer types menu.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={uploading || images.length >= 10}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? <Loader2 className="animate-spin" /> : <ImagePlus />}
          Upload
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={(e) => void onUpload(e.target.files?.[0])}
        />
      </div>
      {loading ? (
        <div className="flex justify-center py-4 text-muted-foreground">
          <Loader2 className="animate-spin" />
        </div>
      ) : images.length === 0 ? (
        <p className="text-sm text-muted-foreground">No images yet.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {images.map((img) => (
            <div key={img.id} className="group relative overflow-hidden rounded-md border bg-muted/30">
              <img src={img.url} alt={img.originalName || "Menu"} className="aspect-square w-full object-cover" />
              <Button
                type="button"
                variant="destructive"
                size="icon"
                className="absolute right-1 top-1 h-7 w-7 opacity-90"
                onClick={() => void onDelete(img.id)}
                aria-label="Remove image"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
