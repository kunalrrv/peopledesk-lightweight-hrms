import { useState } from "react";
import { Link, useRoute } from "wouter";
import { trpc } from "@/_core/trpc";
import AppShell from "@/components/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { money, dateLabel, FREQUENCY_LABEL } from "@/lib/format";
import { downloadBase64 } from "@/lib/download";
import { ArrowLeft, CheckCircle2, Download, Loader2 } from "lucide-react";

export default function PayrollDetail() {
  const [, params] = useRoute("/app/payroll/:id");
  const id = params?.id ?? "";
  const utils = trpc.useUtils();
  const run = trpc.payroll.get.useQuery({ id }, { enabled: !!id });
  const payslipPdf = trpc.payslips.pdf.useMutation();
  const [downloading, setDownloading] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  async function downloadPayslip(employeeId: string) {
    setPdfError(null);
    setDownloading(employeeId);
    try {
      const res = await payslipPdf.mutateAsync({ runId: id, employeeId });
      downloadBase64(res.filename, res.base64);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Could not download payslip");
    } finally {
      setDownloading(null);
    }
  }
  const finalize = trpc.payroll.finalize.useMutation({
    onSuccess: () => {
      utils.payroll.get.invalidate({ id });
      utils.payroll.list.invalidate();
      utils.dashboard.overview.invalidate();
    },
  });

  return (
    <AppShell>
      <Link to="/app/payroll" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to payroll
      </Link>

      {run.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {run.error && <p className="text-sm text-destructive">{run.error.message}</p>}

      {run.data && (
        <>
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight">{run.data.run.periodLabel}</h1>
                <span
                  className={
                    run.data.run.status === "finalized"
                      ? "rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground"
                      : "rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
                  }
                >
                  {run.data.run.status}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {dateLabel(run.data.run.periodStart)} – {dateLabel(run.data.run.periodEnd)} ·{" "}
                {FREQUENCY_LABEL[run.data.run.payFrequency] ?? run.data.run.payFrequency}
              </p>
            </div>
            {run.data.run.status === "draft" && (
              <Button onClick={() => finalize.mutate({ id })} disabled={finalize.isPending}>
                <CheckCircle2 className="h-4 w-4" />
                {finalize.isPending ? "Finalizing…" : "Finalize payroll"}
              </Button>
            )}
          </div>

          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Gross total</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold">{money(run.data.run.grossTotal)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Deductions</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold">{money(run.data.run.deductionsTotal)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Net total</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold">{money(run.data.run.netTotal)}</p>
              </CardContent>
            </Card>
          </div>

          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle className="text-base">Employee breakdown</CardTitle>
            </CardHeader>
            {pdfError && <p className="px-6 pb-2 text-sm text-destructive">{pdfError}</p>}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Employee</th>
                    <th className="px-4 py-3 font-medium">Base pay</th>
                    <th className="px-4 py-3 font-medium">Holiday pay</th>
                    <th className="px-4 py-3 font-medium">Allowances</th>
                    <th className="px-4 py-3 font-medium">Deductions</th>
                    <th className="px-4 py-3 font-medium">Net pay</th>
                    <th className="px-4 py-3 font-medium text-right">Payslip</th>
                  </tr>
                </thead>
                <tbody>
                  {run.data.items.map(({ item, employee }) => (
                    <tr key={item.id} className="border-b border-border/60 last:border-0">
                      <td className="px-4 py-3">
                        <p className="font-medium">{employee.fullName}</p>
                        <p className="text-xs text-muted-foreground">{employee.designation}</p>
                      </td>
                      <td className="px-4 py-3">{money(item.basePay)}</td>
                      <td className="px-4 py-3">{money(item.holidayPay)}</td>
                      <td className="px-4 py-3">{money(item.allowances)}</td>
                      <td className="px-4 py-3">{money(item.deductions)}</td>
                      <td className="px-4 py-3 font-semibold">{money(item.netPay)}</td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={downloading === employee.id}
                          onClick={() => downloadPayslip(employee.id)}
                        >
                          {downloading === employee.id ? (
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
            {run.data.items.length === 0 && (
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No active employees were included in this run.
              </CardContent>
            )}
          </Card>
        </>
      )}
    </AppShell>
  );
}
