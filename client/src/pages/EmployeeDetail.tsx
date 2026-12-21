import { useState, type FormEvent } from "react";
import { Link, useRoute, useLocation } from "wouter";
import { trpc } from "@/_core/trpc";
import AppShell from "@/components/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { money, dateLabel, STATUS_LABEL, FREQUENCY_LABEL, EMPLOYMENT_LABEL } from "@/lib/format";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";

export default function EmployeeDetail() {
  const [, params] = useRoute("/app/employees/:id");
  const id = params?.id ?? "";
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  const emp = trpc.employees.get.useQuery({ id }, { enabled: !!id });
  const update = trpc.employees.update.useMutation({
    onSuccess: () => {
      utils.employees.get.invalidate({ id });
      utils.employees.list.invalidate();
      setEditing(false);
    },
  });
  const remove = trpc.employees.remove.useMutation({
    onSuccess: () => {
      utils.employees.list.invalidate();
      navigate("/app/employees");
    },
  });
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  function startEdit() {
    if (!emp.data) return;
    setForm({
      fullName: emp.data.fullName,
      email: emp.data.email ?? "",
      phone: emp.data.phone ?? "",
      designation: emp.data.designation,
      department: emp.data.department ?? "",
      employmentType: emp.data.employmentType,
      joinDate: emp.data.joinDate,
      salary: String(emp.data.salary / 100),
      holidayPay: String(emp.data.holidayPay / 100),
      payFrequency: emp.data.payFrequency,
      bankAccount: emp.data.bankAccount ?? "",
      taxId: emp.data.taxId ?? "",
      status: emp.data.status,
      notes: emp.data.notes ?? "",
    });
    setEditing(true);
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    try {
      await update.mutateAsync({
        id,
        data: {
          fullName: form.fullName.trim(),
          email: form.email.trim() || null,
          phone: form.phone.trim() || null,
          designation: form.designation.trim(),
          department: form.department.trim() || null,
          employmentType: form.employmentType as "full_time" | "part_time" | "contract",
          joinDate: form.joinDate,
          salary: Math.round(Number(form.salary || 0) * 100),
          holidayPay: Math.round(Number(form.holidayPay || 0) * 100),
          payFrequency: form.payFrequency as "monthly" | "biweekly" | "weekly",
          bankAccount: form.bankAccount.trim() || null,
          taxId: form.taxId.trim() || null,
          status: form.status as "active" | "on_leave" | "inactive",
          notes: form.notes.trim() || null,
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update employee");
    }
  }

  async function onDelete() {
    if (!confirm("Delete this employee? Their payroll history will also be removed.")) return;
    await remove.mutateAsync({ id });
  }

  return (
    <AppShell>
      <Link to="/app/employees" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to employees
      </Link>

      {emp.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {emp.error && <p className="text-sm text-destructive">{emp.error.message}</p>}

      {emp.data && !editing && (
        <>
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">{emp.data.fullName}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {emp.data.designation}
                {emp.data.department ? ` · ${emp.data.department}` : ""}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={startEdit}>
                <Pencil className="h-4 w-4" /> Edit
              </Button>
              <Button variant="outline" onClick={onDelete} disabled={remove.isPending}>
                <Trash2 className="h-4 w-4" /> Delete
              </Button>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Compensation</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <Field label="Monthly salary" value={money(emp.data.salary)} />
                <Field label="Monthly holiday pay" value={money(emp.data.holidayPay)} />
                <Field label="Pay frequency" value={FREQUENCY_LABEL[emp.data.payFrequency] ?? emp.data.payFrequency} />
                <Field label="Employment type" value={EMPLOYMENT_LABEL[emp.data.employmentType] ?? emp.data.employmentType} />
                <Field label="Bank account" value={emp.data.bankAccount ?? "—"} />
                <Field label="Tax ID" value={emp.data.taxId ?? "—"} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Profile</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Field label="Status" value={STATUS_LABEL[emp.data.status] ?? emp.data.status} />
                <Field label="Join date" value={dateLabel(emp.data.joinDate)} />
                <Field label="Email" value={emp.data.email ?? "—"} />
                <Field label="Phone" value={emp.data.phone ?? "—"} />
              </CardContent>
            </Card>
          </div>

          {emp.data.notes && (
            <Card className="mt-4">
              <CardHeader>
                <CardTitle className="text-base">Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">{emp.data.notes}</p>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {emp.data && editing && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Edit employee</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Full name</Label>
                  <Input value={form.fullName ?? ""} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
                </div>
                <div className="space-y-2">
                  <Label>Designation</Label>
                  <Input value={form.designation ?? ""} onChange={(e) => setForm({ ...form, designation: e.target.value })} required />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Phone</Label>
                  <Input value={form.phone ?? ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Department</Label>
                  <Input value={form.department ?? ""} onChange={(e) => setForm({ ...form, department: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Employment type</Label>
                  <select
                    value={form.employmentType ?? "full_time"}
                    onChange={(e) => setForm({ ...form, employmentType: e.target.value })}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm"
                  >
                    <option value="full_time">Full-time</option>
                    <option value="part_time">Part-time</option>
                    <option value="contract">Contract</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Join date</Label>
                  <Input type="date" value={form.joinDate ?? ""} onChange={(e) => setForm({ ...form, joinDate: e.target.value })} required />
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <select
                    value={form.status ?? "active"}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm"
                  >
                    <option value="active">Active</option>
                    <option value="on_leave">On leave</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Monthly salary (USD)</Label>
                  <Input type="number" min="0" step="0.01" value={form.salary ?? ""} onChange={(e) => setForm({ ...form, salary: e.target.value })} required />
                </div>
                <div className="space-y-2">
                  <Label>Monthly holiday pay (USD)</Label>
                  <Input type="number" min="0" step="0.01" value={form.holidayPay ?? ""} onChange={(e) => setForm({ ...form, holidayPay: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Pay frequency</Label>
                  <select
                    value={form.payFrequency ?? "monthly"}
                    onChange={(e) => setForm({ ...form, payFrequency: e.target.value })}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="biweekly">Bi-weekly</option>
                    <option value="weekly">Weekly</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Bank account</Label>
                  <Input value={form.bankAccount ?? ""} onChange={(e) => setForm({ ...form, bankAccount: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Tax ID</Label>
                  <Input value={form.taxId ?? ""} onChange={(e) => setForm({ ...form, taxId: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Notes</Label>
                <textarea
                  value={form.notes ?? ""}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  rows={2}
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm"
                />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={update.isPending}>
                  {update.isPending ? "Saving…" : "Save changes"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </AppShell>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  );
}
