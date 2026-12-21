import { useState, type FormEvent } from "react";
import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import AppShell from "@/components/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { money, STATUS_LABEL, FREQUENCY_LABEL, EMPLOYMENT_LABEL } from "@/lib/format";
import { Plus, Search, X, Users } from "lucide-react";

type FormState = {
  fullName: string;
  email: string;
  phone: string;
  designation: string;
  department: string;
  employmentType: "full_time" | "part_time" | "contract";
  joinDate: string;
  salary: string;
  holidayPay: string;
  payFrequency: "monthly" | "biweekly" | "weekly";
  bankAccount: string;
  taxId: string;
  status: "active" | "on_leave" | "inactive";
  notes: string;
};

const EMPTY: FormState = {
  fullName: "",
  email: "",
  phone: "",
  designation: "",
  department: "",
  employmentType: "full_time",
  joinDate: new Date().toISOString().slice(0, 10),
  salary: "",
  holidayPay: "",
  payFrequency: "monthly",
  bankAccount: "",
  taxId: "",
  status: "active",
  notes: "",
};

export default function Employees() {
  const utils = trpc.useUtils();
  const list = trpc.employees.list.useQuery();
  const create = trpc.employees.create.useMutation({ onSuccess: () => utils.employees.list.invalidate() });
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [error, setError] = useState<string | null>(null);

  const filtered = (list.data ?? []).filter((e) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      e.fullName.toLowerCase().includes(q) ||
      (e.designation ?? "").toLowerCase().includes(q) ||
      (e.department ?? "").toLowerCase().includes(q)
    );
  });

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    try {
      await create.mutateAsync({
        fullName: form.fullName.trim(),
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        designation: form.designation.trim(),
        department: form.department.trim() || null,
        employmentType: form.employmentType,
        joinDate: form.joinDate,
        salary: Math.round(Number(form.salary || 0) * 100),
        holidayPay: Math.round(Number(form.holidayPay || 0) * 100),
        payFrequency: form.payFrequency,
        bankAccount: form.bankAccount.trim() || null,
        taxId: form.taxId.trim() || null,
        status: form.status,
        notes: form.notes.trim() || null,
      });
      setForm(EMPTY);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save employee");
    }
  }

  return (
    <AppShell>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Employees</h1>
          <p className="mt-1 text-sm text-muted-foreground">People in your company and their pay details.</p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />
          Add employee
        </Button>
      </div>

      <div className="mb-4 flex items-center gap-2 rounded-lg border border-border bg-card px-3">
        <Search className="h-4 w-4 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, designation or department…"
          className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>

      {list.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {list.error && <p className="text-sm text-destructive">{list.error.message}</p>}

      {list.data && list.data.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <Users className="h-5 w-5" />
            </span>
            <h3 className="text-base font-semibold">No employees yet</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Add your first team member to start building payroll. You can set their designation, salary, holiday pay
              and pay frequency.
            </p>
            <Button className="mt-5" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" />
              Add your first employee
            </Button>
          </CardContent>
        </Card>
      )}

      {filtered.length > 0 && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Employee</th>
                  <th className="px-4 py-3 font-medium">Designation</th>
                  <th className="px-4 py-3 font-medium">Salary / mo</th>
                  <th className="px-4 py-3 font-medium">Holiday pay</th>
                  <th className="px-4 py-3 font-medium">Frequency</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((e) => (
                  <tr key={e.id} className="border-b border-border/60 last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <Link to={`/app/employees/${e.id}`} className="font-medium hover:text-primary">
                        {e.fullName}
                      </Link>
                      <p className="text-xs text-muted-foreground">{e.email ?? "—"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p>{e.designation}</p>
                      <p className="text-xs text-muted-foreground">
                        {e.department ?? "—"} · {EMPLOYMENT_LABEL[e.employmentType] ?? e.employmentType}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-medium">{money(e.salary)}</td>
                    <td className="px-4 py-3">{money(e.holidayPay)}</td>
                    <td className="px-4 py-3">{FREQUENCY_LABEL[e.payFrequency] ?? e.payFrequency}</td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          e.status === "active"
                            ? "rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground"
                            : "rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
                        }
                      >
                        {STATUS_LABEL[e.status] ?? e.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {list.data && list.data.length > 0 && filtered.length === 0 && (
        <p className="py-8 text-center text-sm text-muted-foreground">No employees match “{query}”.</p>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4">
          <div className="my-8 w-full max-w-2xl rounded-xl border border-border bg-card shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <h2 className="text-lg font-semibold">Add employee</h2>
              <button onClick={() => setOpen(false)} className="rounded-md p-1 hover:bg-muted" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={onSubmit} className="space-y-4 p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full name</Label>
                  <Input id="fullName" value={form.fullName} onChange={(e) => set("fullName", e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="designation">Designation</Label>
                  <Input
                    id="designation"
                    value={form.designation}
                    onChange={(e) => set("designation", e.target.value)}
                    placeholder="Product Designer"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone</Label>
                  <Input id="phone" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="department">Department</Label>
                  <Input id="department" value={form.department} onChange={(e) => set("department", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="employmentType">Employment type</Label>
                  <select
                    id="employmentType"
                    value={form.employmentType}
                    onChange={(e) => set("employmentType", e.target.value as FormState["employmentType"])}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    <option value="full_time">Full-time</option>
                    <option value="part_time">Part-time</option>
                    <option value="contract">Contract</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="joinDate">Join date</Label>
                  <Input id="joinDate" type="date" value={form.joinDate} onChange={(e) => set("joinDate", e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="status">Status</Label>
                  <select
                    id="status"
                    value={form.status}
                    onChange={(e) => set("status", e.target.value as FormState["status"])}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    <option value="active">Active</option>
                    <option value="on_leave">On leave</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="salary">Monthly salary (USD)</Label>
                  <Input
                    id="salary"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.salary}
                    onChange={(e) => set("salary", e.target.value)}
                    placeholder="4500"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="holidayPay">Monthly holiday pay (USD)</Label>
                  <Input
                    id="holidayPay"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.holidayPay}
                    onChange={(e) => set("holidayPay", e.target.value)}
                    placeholder="200"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="payFrequency">Pay frequency</Label>
                  <select
                    id="payFrequency"
                    value={form.payFrequency}
                    onChange={(e) => set("payFrequency", e.target.value as FormState["payFrequency"])}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="biweekly">Bi-weekly</option>
                    <option value="weekly">Weekly</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bankAccount">Bank account</Label>
                  <Input id="bankAccount" value={form.bankAccount} onChange={(e) => set("bankAccount", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="taxId">Tax ID</Label>
                  <Input id="taxId" value={form.taxId} onChange={(e) => set("taxId", e.target.value)} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <textarea
                  id="notes"
                  value={form.notes}
                  onChange={(e) => set("notes", e.target.value)}
                  rows={2}
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={create.isPending}>
                  {create.isPending ? "Saving…" : "Save employee"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
