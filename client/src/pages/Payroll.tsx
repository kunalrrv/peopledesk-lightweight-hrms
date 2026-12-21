import { useState, type FormEvent } from "react";
import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import AppShell from "@/components/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { money, dateLabel, FREQUENCY_LABEL } from "@/lib/format";
import { Plus, Wallet, X, ArrowRight } from "lucide-react";

function monthRange() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const label = now.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  return {
    label,
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

export default function Payroll() {
  const utils = trpc.useUtils();
  const list = trpc.payroll.list.useQuery();
  const generate = trpc.payroll.generate.useMutation({
    onSuccess: () => {
      utils.payroll.list.invalidate();
      utils.dashboard.overview.invalidate();
      setOpen(false);
    },
  });
  const initial = monthRange();
  const [open, setOpen] = useState(false);
  const [periodLabel, setPeriodLabel] = useState(initial.label);
  const [periodStart, setPeriodStart] = useState(initial.start);
  const [periodEnd, setPeriodEnd] = useState(initial.end);
  const [payFrequency, setPayFrequency] = useState<"monthly" | "biweekly" | "weekly">("monthly");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    try {
      await generate.mutateAsync({ periodLabel, periodStart, periodEnd, payFrequency });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate payroll");
    }
  }

  return (
    <AppShell>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Payroll</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Generate payroll whenever you need it. Active employees are included automatically.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />
          Generate payroll
        </Button>
      </div>

      {list.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {list.error && <p className="text-sm text-destructive">{list.error.message}</p>}

      {list.data && list.data.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <Wallet className="h-5 w-5" />
            </span>
            <h3 className="text-base font-semibold">No payroll runs yet</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Generate your first run to calculate pay for every active employee. You can choose monthly, bi-weekly or
              weekly frequency.
            </p>
            <Button className="mt-5" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" />
              Generate your first payroll
            </Button>
          </CardContent>
        </Card>
      )}

      {list.data && list.data.length > 0 && (
        <div className="space-y-3">
          {list.data.map((run) => (
            <Card key={run.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium">{run.periodLabel}</p>
                    <span
                      className={
                        run.status === "finalized"
                          ? "rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground"
                          : "rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
                      }
                    >
                      {run.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {dateLabel(run.periodStart)} – {dateLabel(run.periodEnd)} · {FREQUENCY_LABEL[run.payFrequency] ?? run.payFrequency}
                  </p>
                </div>
                <div className="flex items-center gap-6">
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Net total</p>
                    <p className="font-semibold">{money(run.netTotal)}</p>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <Link to={`/app/payroll/${run.id}`}>
                      View <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4">
          <div className="my-8 w-full max-w-lg rounded-xl border border-border bg-card shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <h2 className="text-lg font-semibold">Generate payroll</h2>
              <button onClick={() => setOpen(false)} className="rounded-md p-1 hover:bg-muted" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={onSubmit} className="space-y-4 p-6">
              <div className="space-y-2">
                <Label htmlFor="periodLabel">Period label</Label>
                <Input id="periodLabel" value={periodLabel} onChange={(e) => setPeriodLabel(e.target.value)} required />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="periodStart">Period start</Label>
                  <Input id="periodStart" type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="periodEnd">Period end</Label>
                  <Input id="periodEnd" type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} required />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="payFrequency">Pay frequency</Label>
                <select
                  id="payFrequency"
                  value={payFrequency}
                  onChange={(e) => setPayFrequency(e.target.value as "monthly" | "biweekly" | "weekly")}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm"
                >
                  <option value="monthly">Monthly — full monthly salary</option>
                  <option value="biweekly">Bi-weekly — half monthly salary</option>
                  <option value="weekly">Weekly — quarter monthly salary</option>
                </select>
                <p className="text-xs text-muted-foreground">
                  Pay is prorated from each employee's monthly salary and holiday pay.
                </p>
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={generate.isPending}>
                  {generate.isPending ? "Generating…" : "Generate payroll"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
