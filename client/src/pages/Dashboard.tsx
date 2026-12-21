import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import AppShell from "@/components/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { money, dateLabel, SUB_STATUS_LABEL, FREQUENCY_LABEL } from "@/lib/format";
import { Users, Wallet, CreditCard, ArrowRight, Plus } from "lucide-react";

export default function Dashboard() {
  const dash = trpc.dashboard.overview.useQuery();
  const isAdmin = dash.data?.membership.role === "hr_admin";

  return (
    <AppShell>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {dash.data?.company.name ?? "Your workspace"} — overview of people, payroll and subscription.
          </p>
        </div>
        {isAdmin && (
          <div className="flex gap-2">
            <Button asChild variant="outline">
              <Link to="/app/employees">
                <Plus className="h-4 w-4" />
                Add employee
              </Link>
            </Button>
            <Button asChild>
              <Link to="/app/payroll">
                <Wallet className="h-4 w-4" />
                Run payroll
              </Link>
            </Button>
          </div>
        )}
      </div>

      {dash.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {dash.error && <p className="text-sm text-destructive">{dash.error.message}</p>}

      {dash.data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Users className="h-4 w-4" /> Employees
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold">{dash.data.employeeCount}</p>
                <p className="mt-1 text-xs text-muted-foreground">{dash.data.activeCount} active</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Wallet className="h-4 w-4" /> Payroll runs
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold">{dash.data.payrollRunCount}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {dash.data.lastRun ? `Last: ${dash.data.lastRun.periodLabel}` : "No runs yet"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <CreditCard className="h-4 w-4" /> Net paid out
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold">{money(dash.data.totalPaidOut)}</p>
                <p className="mt-1 text-xs text-muted-foreground">Across all runs</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <CreditCard className="h-4 w-4" /> Subscription
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold capitalize">{dash.data.company.plan}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {SUB_STATUS_LABEL[dash.data.company.subscriptionStatus] ?? dash.data.company.subscriptionStatus} ·{" "}
                  {money(dash.data.company.monthlyPrice)}/mo
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Latest payroll run</CardTitle>
              </CardHeader>
              <CardContent>
                {dash.data.lastRun ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{dash.data.lastRun.periodLabel}</p>
                        <p className="text-xs text-muted-foreground">
                          {dateLabel(dash.data.lastRun.periodStart)} – {dateLabel(dash.data.lastRun.periodEnd)} ·{" "}
                          {FREQUENCY_LABEL[dash.data.lastRun.payFrequency]}
                        </p>
                      </div>
                      <span
                        className={
                          dash.data.lastRun.status === "finalized"
                            ? "rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground"
                            : "rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
                        }
                      >
                        {dash.data.lastRun.status}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/60 p-3 text-sm">
                      <div>
                        <p className="text-xs text-muted-foreground">Gross</p>
                        <p className="font-medium">{money(dash.data.lastRun.grossTotal)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Deductions</p>
                        <p className="font-medium">{money(dash.data.lastRun.deductionsTotal)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Net</p>
                        <p className="font-medium">{money(dash.data.lastRun.netTotal)}</p>
                      </div>
                    </div>
                    {isAdmin && (
                      <Button asChild variant="outline" size="sm">
                        <Link to={`/app/payroll/${dash.data.lastRun.id}`}>
                          View run <ArrowRight className="h-4 w-4" />
                        </Link>
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-border p-6 text-center">
                    <p className="text-sm font-medium">No payroll runs yet</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Add your employees, then generate your first payroll run.
                    </p>
                    {isAdmin && (
                      <Button asChild size="sm" className="mt-4">
                        <Link to="/app/payroll">Go to payroll</Link>
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Subscription</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Plan</span>
                  <span className="font-medium capitalize">{dash.data.company.plan}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Status</span>
                  <span className="font-medium">
                    {SUB_STATUS_LABEL[dash.data.company.subscriptionStatus] ?? dash.data.company.subscriptionStatus}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Monthly price</span>
                  <span className="font-medium">{money(dash.data.company.monthlyPrice)}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Current period ends</span>
                  <span className="font-medium">{dateLabel(dash.data.company.currentPeriodEnd)}</span>
                </div>
                {isAdmin && (
                  <Button asChild variant="outline" size="sm">
                    <Link to="/app/subscription">
                      Manage subscription <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </AppShell>
  );
}
