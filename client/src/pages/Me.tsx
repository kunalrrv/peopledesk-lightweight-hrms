import { useState } from "react";
import { trpc } from "@/_core/trpc";
import AppShell from "@/components/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { money, dateLabel, FREQUENCY_LABEL, STATUS_LABEL, ROLE_LABEL } from "@/lib/format";
import { downloadBase64 } from "@/lib/download";
import { User, Wallet, Download, Loader2 } from "lucide-react";

export default function Me() {
  const me = trpc.me.overview.useQuery();
  const payslipPdf = trpc.payslips.pdf.useMutation();
  const [downloading, setDownloading] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  async function downloadPayslip(runId: string) {
    setPdfError(null);
    setDownloading(runId);
    try {
      const res = await payslipPdf.mutateAsync({ runId });
      downloadBase64(res.filename, res.base64);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Could not download payslip");
    } finally {
      setDownloading(null);
    }
  }

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">My profile</h1>
        <p className="mt-1 text-sm text-muted-foreground">Your details and payslips in this workspace.</p>
      </div>

      {me.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {me.error && <p className="text-sm text-destructive">{me.error.message}</p>}

      {me.data && (
        <>
          <Card className="mb-6">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 py-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <User className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-semibold">{me.data.employee?.fullName ?? "No employee record linked"}</p>
                  <p className="text-sm text-muted-foreground">
                    {me.data.employee?.designation ?? "—"} · {ROLE_LABEL[me.data.membership.role] ?? me.data.membership.role}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Company</p>
                <p className="text-sm font-medium">{me.data.company.name}</p>
              </div>
            </CardContent>
          </Card>

          {me.data.employee ? (
            <>
              <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Monthly salary</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-semibold">{money(me.data.employee.salary)}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Holiday pay</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-semibold">{money(me.data.employee.holidayPay)}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Pay frequency</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-semibold">{FREQUENCY_LABEL[me.data.employee.payFrequency] ?? me.data.employee.payFrequency}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">Status</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-semibold">{STATUS_LABEL[me.data.employee.status] ?? me.data.employee.status}</p>
                  </CardContent>
                </Card>
              </div>

              <Card className="overflow-hidden">
                <CardHeader>
                  <CardTitle className="text-base">My payslips</CardTitle>
                </CardHeader>
                {pdfError && <p className="px-6 pb-2 text-sm text-destructive">{pdfError}</p>}
                {me.data.payslips.length === 0 ? (
                  <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                    <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
                      <Wallet className="h-4 w-4" />
                    </span>
                    <p className="text-sm font-medium">No payslips yet</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Payslips appear here once HR generates a payroll run that includes you.
                    </p>
                  </CardContent>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-y border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                          <th className="px-4 py-3 font-medium">Period</th>
                          <th className="px-4 py-3 font-medium">Base pay</th>
                          <th className="px-4 py-3 font-medium">Holiday pay</th>
                          <th className="px-4 py-3 font-medium">Deductions</th>
                          <th className="px-4 py-3 font-medium">Net pay</th>
                          <th className="px-4 py-3 font-medium">Status</th>
                          <th className="px-4 py-3 font-medium text-right">Payslip</th>
                        </tr>
                      </thead>
                      <tbody>
                        {me.data.payslips.map(({ item, run }) => (
                          <tr key={item.id} className="border-b border-border/60 last:border-0">
                            <td className="px-4 py-3">
                              <p className="font-medium">{run.periodLabel}</p>
                              <p className="text-xs text-muted-foreground">
                                {dateLabel(run.periodStart)} – {dateLabel(run.periodEnd)}
                              </p>
                            </td>
                            <td className="px-4 py-3">{money(item.basePay)}</td>
                            <td className="px-4 py-3">{money(item.holidayPay)}</td>
                            <td className="px-4 py-3">{money(item.deductions)}</td>
                            <td className="px-4 py-3 font-semibold">{money(item.netPay)}</td>
                            <td className="px-4 py-3">
                              <span
                                className={
                                  run.status === "finalized"
                                    ? "rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground"
                                    : "rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
                                }
                              >
                                {run.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={downloading === run.id}
                                onClick={() => downloadPayslip(run.id)}
                              >
                                {downloading === run.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Download className="h-3.5 w-3.5" />
                                )}
                                PDF
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </>
          ) : (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-14 text-center">
                <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <User className="h-5 w-5" />
                </span>
                <h3 className="text-base font-semibold">No employee record linked yet</h3>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  Ask your HR admin to link your account to your employee record. Once linked, your profile and payslips
                  will appear here.
                </p>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </AppShell>
  );
}
