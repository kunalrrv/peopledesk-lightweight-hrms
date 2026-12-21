import { useState, type FormEvent } from "react";
import { trpc } from "@/_core/trpc";
import AppShell from "@/components/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dateLabel, LEAVE_TYPE_LABEL, LEAVE_STATUS_LABEL } from "@/lib/format";
import { CalendarDays, Check, X, Plus } from "lucide-react";

function StatusPill({ status }: { status: string }) {
  const cls =
    status === "approved"
      ? "bg-accent text-accent-foreground"
      : status === "rejected"
        ? "bg-destructive/10 text-destructive"
        : "bg-muted text-muted-foreground";
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>
      {LEAVE_STATUS_LABEL[status] ?? status}
    </span>
  );
}

export default function Leaves() {
  const utils = trpc.useUtils();
  const me = trpc.me.overview.useQuery();
  const isAdmin = me.data?.membership.role === "hr_admin";
  const hasEmployee = !!me.data?.employee;

  const all = trpc.leaves.list.useQuery(undefined, { enabled: isAdmin });
  const mine = trpc.leaves.mine.useQuery(undefined, { enabled: !isAdmin });
  const request = trpc.leaves.request.useMutation({
    onSuccess: () => {
      utils.leaves.mine.invalidate();
      utils.leaves.list.invalidate();
      setOpen(false);
      setForm(EMPTY);
    },
  });
  const review = trpc.leaves.review.useMutation({
    onSuccess: () => {
      utils.leaves.list.invalidate();
      utils.leaves.mine.invalidate();
    },
  });

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    try {
      await request.mutateAsync({
        leaveType: form.leaveType,
        startDate: form.startDate,
        endDate: form.endDate,
        reason: form.reason.trim() || null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit leave request");
    }
  }

  const pendingCount = isAdmin
    ? (all.data ?? []).filter((r) => r.leave.status === "pending").length
    : 0;

  return (
    <AppShell>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Leaves</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isAdmin
              ? "Review and approve leave requests from your team."
              : "Request time off and track the status of your requests."}
          </p>
        </div>
        {!isAdmin && (
          <Button onClick={() => setOpen(true)} disabled={!hasEmployee}>
            <Plus className="h-4 w-4" /> Request leave
          </Button>
        )}
      </div>

      {isAdmin && (
        <>
          {all.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {all.error && <p className="text-sm text-destructive">{all.error.message}</p>}
          {all.data && all.data.length === 0 && (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <CalendarDays className="h-5 w-5" />
                </span>
                <h3 className="text-base font-semibold">No leave requests yet</h3>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  When employees request time off, their requests will appear here for you to approve or reject.
                </p>
              </CardContent>
            </Card>
          )}
          {all.data && all.data.length > 0 && (
            <Card className="overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">All requests</CardTitle>
                {pendingCount > 0 && (
                  <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
                    {pendingCount} pending
                  </span>
                )}
              </CardHeader>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-y border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="px-4 py-3 font-medium">Employee</th>
                      <th className="px-4 py-3 font-medium">Type</th>
                      <th className="px-4 py-3 font-medium">Dates</th>
                      <th className="px-4 py-3 font-medium">Days</th>
                      <th className="px-4 py-3 font-medium">Reason</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {all.data.map(({ leave, employee }) => (
                      <tr key={leave.id} className="border-b border-border/60 last:border-0">
                        <td className="px-4 py-3">
                          <p className="font-medium">{employee.fullName}</p>
                          <p className="text-xs text-muted-foreground">{employee.designation}</p>
                        </td>
                        <td className="px-4 py-3">{LEAVE_TYPE_LABEL[leave.leaveType] ?? leave.leaveType}</td>
                        <td className="px-4 py-3">
                          {dateLabel(leave.startDate)} – {dateLabel(leave.endDate)}
                        </td>
                        <td className="px-4 py-3">{leave.days}</td>
                        <td className="max-w-[220px] px-4 py-3 text-muted-foreground">
                          <p className="truncate" title={leave.reason ?? ""}>
                            {leave.reason ?? "—"}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <StatusPill status={leave.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          {leave.status === "pending" ? (
                            <div className="inline-flex gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={review.isPending}
                                onClick={() => review.mutate({ id: leave.id, status: "approved" })}
                              >
                                <Check className="h-3.5 w-3.5" /> Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={review.isPending}
                                onClick={() => review.mutate({ id: leave.id, status: "rejected" })}
                              >
                                <X className="h-3.5 w-3.5" /> Reject
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              {leave.reviewedAt ? dateLabel(leave.reviewedAt) : "—"}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}

      {!isAdmin && (
        <>
          {mine.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {mine.error && <p className="text-sm text-destructive">{mine.error.message}</p>}
          {!hasEmployee && me.data && (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-14 text-center">
                <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <CalendarDays className="h-5 w-5" />
                </span>
                <h3 className="text-base font-semibold">No employee record linked yet</h3>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  Ask your HR admin to link your account to your employee record before requesting leave.
                </p>
              </CardContent>
            </Card>
          )}
          {hasEmployee && mine.data && mine.data.length === 0 && (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <CalendarDays className="h-5 w-5" />
                </span>
                <h3 className="text-base font-semibold">No leave requests yet</h3>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  Request time off and your HR admin will review it. You'll see the status here.
                </p>
                <Button className="mt-5" onClick={() => setOpen(true)}>
                  <Plus className="h-4 w-4" /> Request leave
                </Button>
              </CardContent>
            </Card>
          )}
          {hasEmployee && mine.data && mine.data.length > 0 && (
            <Card className="overflow-hidden">
              <CardHeader>
                <CardTitle className="text-base">My requests</CardTitle>
              </CardHeader>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-y border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="px-4 py-3 font-medium">Type</th>
                      <th className="px-4 py-3 font-medium">Dates</th>
                      <th className="px-4 py-3 font-medium">Days</th>
                      <th className="px-4 py-3 font-medium">Reason</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mine.data.map((leave) => (
                      <tr key={leave.id} className="border-b border-border/60 last:border-0">
                        <td className="px-4 py-3 font-medium">{LEAVE_TYPE_LABEL[leave.leaveType] ?? leave.leaveType}</td>
                        <td className="px-4 py-3">
                          {dateLabel(leave.startDate)} – {dateLabel(leave.endDate)}
                        </td>
                        <td className="px-4 py-3">{leave.days}</td>
                        <td className="max-w-[240px] px-4 py-3 text-muted-foreground">
                          <p className="truncate" title={leave.reason ?? ""}>
                            {leave.reason ?? "—"}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <StatusPill status={leave.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4">
          <div className="my-8 w-full max-w-lg rounded-xl border border-border bg-card shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <h2 className="text-lg font-semibold">Request leave</h2>
              <button onClick={() => setOpen(false)} className="rounded-md p-1 hover:bg-muted" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={onSubmit} className="space-y-4 p-6">
              <div className="space-y-2">
                <Label htmlFor="leaveType">Leave type</Label>
                <select
                  id="leaveType"
                  value={form.leaveType}
                  onChange={(e) => setForm({ ...form, leaveType: e.target.value as typeof form.leaveType })}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm"
                >
                  <option value="annual">Annual leave</option>
                  <option value="sick">Sick leave</option>
                  <option value="unpaid">Unpaid leave</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="startDate">Start date</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endDate">End date</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="reason">Reason (optional)</Label>
                <textarea
                  id="reason"
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  rows={3}
                  maxLength={1000}
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm"
                />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={request.isPending}>
                  {request.isPending ? "Submitting…" : "Submit request"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}

const EMPTY = {
  leaveType: "annual" as "annual" | "sick" | "unpaid" | "other",
  startDate: new Date().toISOString().slice(0, 10),
  endDate: new Date().toISOString().slice(0, 10),
  reason: "",
};
