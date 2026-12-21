import { trpc } from "@/_core/trpc";
import AppShell from "@/components/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { dateLabel, ROLE_LABEL } from "@/lib/format";
import { UserCog } from "lucide-react";

export default function Team() {
  const utils = trpc.useUtils();
  const team = trpc.team.list.useQuery();
  const employees = trpc.employees.list.useQuery();
  const setRole = trpc.team.setRole.useMutation({ onSuccess: () => utils.team.list.invalidate() });
  const link = trpc.team.linkEmployee.useMutation({ onSuccess: () => utils.team.list.invalidate() });

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Team</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          People with access to this workspace. Link an employee record so they can see their own payslips.
        </p>
      </div>

      {team.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {team.error && <p className="text-sm text-destructive">{team.error.message}</p>}

      {team.data && team.data.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <UserCog className="h-5 w-5" />
            </span>
            <h3 className="text-base font-semibold">No team members yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">Invite people by having them sign up for your workspace.</p>
          </CardContent>
        </Card>
      )}

      {team.data && team.data.length > 0 && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Member</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Linked employee</th>
                  <th className="px-4 py-3 font-medium">Joined</th>
                </tr>
              </thead>
              <tbody>
                {team.data.map((m) => (
                  <tr key={m.id} className="border-b border-border/60 last:border-0">
                    <td className="px-4 py-3">
                      <p className="font-medium">{m.name ?? "—"}</p>
                      <p className="text-xs text-muted-foreground">{m.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={m.role}
                        onChange={(e) => setRole.mutate({ membershipId: m.id, role: e.target.value as "hr_admin" | "employee" })}
                        className="h-8 rounded-md border border-input bg-transparent px-2 text-sm"
                      >
                        <option value="hr_admin">{ROLE_LABEL.hr_admin}</option>
                        <option value="employee">{ROLE_LABEL.employee}</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={m.employeeId ?? ""}
                        onChange={(e) => link.mutate({ membershipId: m.id, employeeId: e.target.value || null })}
                        className="h-8 max-w-[220px] rounded-md border border-input bg-transparent px-2 text-sm"
                      >
                        <option value="">Not linked</option>
                        {(employees.data ?? []).map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.fullName}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{dateLabel(m.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </AppShell>
  );
}
