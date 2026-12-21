import { useEffect, useState } from "react";
import { Loader2, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Switch } from "../components/ui/switch";
import { Badge } from "../components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableSerialCell, TableSerialHead } from "../components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { DataState, Field, PageHeader } from "../components/PageParts";
import { StatusBadge } from "../components/StatusBadge";
import { useLimits } from "../components/LimitsContext";
import {
  apiGet,
  apiPost,
  apiPut,
  errMsg,
  formatDate,
  unwrapList,
  useAsync,
  type Branch,
  type Staff,
  type StaffRole,
} from "@/app/utils";

export default function StaffPage() {
  const staff = useAsync(async () => unwrapList<Staff>(await apiGet("/tenant/staff")));
  const roles = useAsync(async () => unwrapList<StaffRole>(await apiGet("/tenant/roles")));
  const branches = useAsync(async () => unwrapList<Branch>(await apiGet("/tenant/branches")));
  const [editing, setEditing] = useState<Staff | "new" | null>(null);
  const { atLimit } = useLimits();
  const staffLimitReached = atLimit("USER") || atLimit("EMPLOYEES");

  return (
    <>
      <PageHeader
        title="Staff"
        actions={
          <Button onClick={() => setEditing("new")} disabled={staffLimitReached}>
            <Plus /> Add staff
          </Button>
        }
      >
        {staffLimitReached ? "Staff limit reached." : null}
      </PageHeader>
      <Tabs defaultValue="staff">
        <TabsList>
          <TabsTrigger value="staff">Staff</TabsTrigger>
          <TabsTrigger value="roles">Roles</TabsTrigger>
        </TabsList>
        <TabsContent value="staff" className="mt-4">
          <Card className="overflow-hidden p-0">
            <DataState
              loading={staff.loading}
              error={staff.error}
              empty={!staff.data?.length}
              emptyMessage="No staff."
              onRetry={staff.reload}
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableSerialHead />
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Branches</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {staff.data?.map((s, i) => (
                    <TableRow key={s.id}>
                      <TableSerialCell index={i} />
                      <TableCell className="font-medium">{s.fullName}</TableCell>
                      <TableCell>{s.email}</TableCell>
                      <TableCell>{s.role?.name ?? "-"}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {s.branches?.length ? (
                            s.branches.map((b) => (
                              <Badge key={b.id} variant="outline">
                                {b.name}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-muted-foreground">All</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={s.isActive ? "ACTIVE" : "INACTIVE"} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">{formatDate(s.createdAt)}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => setEditing(s)} aria-label="Edit">
                          <Pencil />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </DataState>
          </Card>
        </TabsContent>
        <TabsContent value="roles" className="mt-4">
          <Card className="overflow-hidden p-0">
            <DataState
              loading={roles.loading}
              error={roles.error}
              empty={!roles.data?.length}
              emptyMessage="No roles."
              onRetry={roles.reload}
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableSerialHead />
                    <TableHead>Role</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Permissions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {roles.data?.map((r, i) => (
                    <TableRow key={r.id}>
                      <TableSerialCell index={i} />
                      <TableCell className="font-medium">{r.name}</TableCell>
                      <TableCell className="text-muted-foreground">{r.code}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {r.permissions?.length ? (
                            r.permissions.map((p) => (
                              <Badge key={p.code} variant="outline">
                                {p.code}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </DataState>
          </Card>
        </TabsContent>
      </Tabs>
      <StaffDialog
        value={editing}
        roles={roles.data ?? []}
        branches={branches.data ?? []}
        onClose={() => setEditing(null)}
        onSaved={staff.reload}
      />
    </>
  );
}

function StaffDialog({
  value,
  roles,
  branches,
  onClose,
  onSaved,
}: {
  value: Staff | "new" | null;
  roles: StaffRole[];
  branches: Branch[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const edit = value && value !== "new" ? value : null;
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roleCode, setRoleCode] = useState("");
  const [branchIds, setBranchIds] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const allBranchRole = roleCode === "OWNER" || roleCode === "SUPER_ADMIN";

  useEffect(() => {
    if (!value) return;
    setFullName(edit?.fullName ?? "");
    setEmail(edit?.email ?? "");
    setPassword("");
    setRoleCode(edit?.role?.code ?? "");
    setBranchIds(edit?.branches?.map((b) => b.id) ?? []);
    setIsActive(edit?.isActive ?? true);
  }, [value, edit]);

  const toggleBranch = (id: string) => {
    setBranchIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const save = async () => {
    if (!fullName.trim() || !email.trim() || !roleCode || (!edit && !password)) {
      toast.error("Fill in all required fields");
      return;
    }
    if (!allBranchRole && branchIds.length === 0) {
      toast.error("Assign at least one branch");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        fullName: fullName.trim(),
        roleCode,
        branchIds: allBranchRole ? [] : branchIds,
        ...(password ? { password } : {}),
      };
      if (edit) {
        await apiPut(`/tenant/staff/${edit.id}`, { ...payload, isActive });
      } else {
        await apiPost("/tenant/staff", {
          ...payload,
          email: email.trim(),
          password,
        });
      }
      toast.success("Saved");
      onClose();
      onSaved();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!value} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{edit ? "Edit staff" : "New staff"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Full name">
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </Field>
          <Field label="Email">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={!!edit} />
          </Field>
          <Field label={edit ? "New password" : "Password"}>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field label="Role">
            <Select value={roleCode || undefined} onValueChange={setRoleCode}>
              <SelectTrigger>
                <SelectValue placeholder="Select" />
              </SelectTrigger>
              <SelectContent>
                {roles
                  .filter((r) => r.code !== "SUPER_ADMIN")
                  .map((r) => (
                    <SelectItem key={r.id} value={r.code}>
                      {r.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Branches">
            {allBranchRole ? (
              <p className="text-sm text-muted-foreground">Owner can access every branch.</p>
            ) : (
              <div className="max-h-40 space-y-2 overflow-y-auto rounded-xl border border-neutral-300 bg-white p-3 shadow-sm">
                {branches.length ? (
                  branches.map((b) => (
                    <label key={b.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={branchIds.includes(b.id)}
                        onChange={() => toggleBranch(b.id)}
                      />
                      <span>
                        {b.name}
                        {b.restaurantName ? (
                          <span className="text-muted-foreground"> · {b.restaurantName}</span>
                        ) : null}
                      </span>
                    </label>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No branches yet.</p>
                )}
              </div>
            )}
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={isActive} onCheckedChange={setIsActive} /> Active
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="animate-spin" />} Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
