import { useState } from "react";
import { trpc } from "@/_core/trpc";
import AppShell from "@/components/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { money, dateLabel, SUB_STATUS_LABEL } from "@/lib/format";
import { loadRazorpay } from "@/lib/download";
import { Check, CreditCard, Loader2, ShieldCheck } from "lucide-react";

const PLAN_DETAILS = [
  {
    key: "starter" as const,
    name: "Starter",
    price: 2900,
    features: ["Up to 10 employees", "Employee records", "On-demand payroll", "Monthly / weekly pay", "HR admin + employee roles"],
  },
  {
    key: "growth" as const,
    name: "Growth",
    price: 5900,
    features: ["Everything in Starter", "Priority support", "Custom pay frequencies", "Subscription history", "Unlimited payroll runs"],
  },
];

type RazorpayResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

export default function Subscription() {
  const utils = trpc.useUtils();
  const sub = trpc.subscription.get.useQuery();
  const status = trpc.payments.status.useQuery();
  const payments = trpc.payments.list.useQuery();
  const changePlan = trpc.subscription.changePlan.useMutation({
    onSuccess: () => {
      utils.subscription.get.invalidate();
      utils.dashboard.overview.invalidate();
    },
  });
  const createOrder = trpc.payments.createOrder.useMutation();
  const verify = trpc.payments.verify.useMutation({
    onSuccess: () => {
      utils.subscription.get.invalidate();
      utils.payments.list.invalidate();
      utils.dashboard.overview.invalidate();
      utils.me.overview.invalidate();
    },
  });

  const [paying, setPaying] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function pay(plan: "starter" | "growth") {
    setError(null);
    setSuccess(null);
    setPaying(plan);
    try {
      const order = await createOrder.mutateAsync({ plan });
      const Razorpay = await loadRazorpay();
      const rzp = new Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "PeopleDesk",
        description: `${plan === "growth" ? "Growth" : "Starter"} plan — monthly subscription`,
        order_id: order.orderId,
        prefill: { name: order.companyName },
        theme: { color: "#0f7a52" },
        handler: async (response: RazorpayResponse) => {
          try {
            await verify.mutateAsync({
              plan,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            setSuccess(`Payment received — your ${plan === "growth" ? "Growth" : "Starter"} plan is active.`);
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not verify the payment.");
          } finally {
            setPaying(null);
          }
        },
        modal: {
          ondismiss: () => setPaying(null),
        },
      });
      rzp.on("payment.failed", (payload: unknown) => {
        const desc = (payload as { error?: { description?: string } })?.error?.description;
        setError(desc ? `Payment failed: ${desc}` : "Payment failed. Please try again.");
        setPaying(null);
      });
      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the payment.");
      setPaying(null);
    }
  }

  const configured = status.data?.configured ?? false;

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Subscription</h1>
        <p className="mt-1 text-sm text-muted-foreground">Your monthly plan and billing status.</p>
      </div>

      {sub.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {sub.error && <p className="text-sm text-destructive">{sub.error.message}</p>}

      {sub.data && (
        <>
          <Card className="mb-6">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 py-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                  <CreditCard className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-semibold capitalize">{sub.data.company.plan} plan</p>
                  <p className="text-sm text-muted-foreground">
                    {SUB_STATUS_LABEL[sub.data.company.subscriptionStatus] ?? sub.data.company.subscriptionStatus} ·{" "}
                    {money(sub.data.company.monthlyPrice)}/month
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Current period ends</p>
                <p className="text-sm font-medium">{dateLabel(sub.data.company.currentPeriodEnd)}</p>
              </div>
            </CardContent>
          </Card>

          {!configured && status.data && (
            <div className="mb-6 flex items-start gap-3 rounded-lg border border-border bg-muted/50 px-4 py-3 text-sm">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="font-medium">Online payments are not configured yet</p>
                <p className="mt-0.5 text-muted-foreground">
                  Add <code className="rounded bg-background px-1">RAZORPAY_KEY_ID</code> and{" "}
                  <code className="rounded bg-background px-1">RAZORPAY_KEY_SECRET</code> under Web Admin → Secrets to
                  enable Razorpay checkout. Until then, plans can be changed without payment below.
                </p>
              </div>
            </div>
          )}

          {success && (
            <p className="mb-4 rounded-lg bg-accent px-4 py-3 text-sm font-medium text-accent-foreground">{success}</p>
          )}
          {error && <p className="mb-4 rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}

          <div className="mb-8 grid gap-4 md:grid-cols-2">
            {PLAN_DETAILS.map((p) => {
              const current = sub.data.company.plan === p.key;
              return (
                <Card key={p.key} className={current ? "border-2 border-primary" : ""}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg">{p.name}</CardTitle>
                      {current && (
                        <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
                          Current plan
                        </span>
                      )}
                    </div>
                    <p className="text-2xl font-semibold">
                      {money(p.price)}
                      <span className="text-sm font-normal text-muted-foreground"> / month</span>
                    </p>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {p.features.map((f) => (
                        <li key={f} className="flex items-center gap-2 text-sm">
                          <Check className="h-4 w-4 text-primary" />
                          {f}
                        </li>
                      ))}
                    </ul>
                    <Button
                      className="mt-5 w-full"
                      variant={current ? "outline" : "default"}
                      disabled={paying !== null || changePlan.isPending}
                      onClick={() => (configured ? pay(p.key) : changePlan.mutate({ plan: p.key }))}
                    >
                      {paying === p.key ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" /> Opening checkout…
                        </>
                      ) : configured ? (
                        current ? `Renew ${p.name} with Razorpay` : `Pay for ${p.name} with Razorpay`
                      ) : (
                        current ? "Current plan" : `Switch to ${p.name}`
                      )}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {payments.data && payments.data.length > 0 && (
            <Card className="mb-6">
              <CardHeader>
                <CardTitle className="text-base">Payments</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-border/60">
                  {payments.data.map((p) => (
                    <li key={p.id} className="flex items-center justify-between py-3 text-sm">
                      <div>
                        <p className="font-medium capitalize">
                          {p.plan} · {p.status}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {p.razorpayPaymentId ?? p.razorpayOrderId}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">
                          {new Intl.NumberFormat("en-US", { style: "currency", currency: p.currency }).format(p.amount / 100)}
                        </p>
                        <p className="text-xs text-muted-foreground">{dateLabel(p.createdAt)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Plan history</CardTitle>
            </CardHeader>
            <CardContent>
              {sub.data.events.length === 0 ? (
                <p className="text-sm text-muted-foreground">No subscription changes yet.</p>
              ) : (
                <ul className="divide-y divide-border/60">
                  {sub.data.events.map((ev) => (
                    <li key={ev.id} className="flex items-center justify-between py-3 text-sm">
                      <div>
                        <p className="font-medium capitalize">
                          {ev.plan} · {SUB_STATUS_LABEL[ev.status] ?? ev.status}
                        </p>
                        <p className="text-xs text-muted-foreground">{ev.note ?? "—"}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">{money(ev.monthlyPrice)}/mo</p>
                        <p className="text-xs text-muted-foreground">{dateLabel(ev.createdAt)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </AppShell>
  );
}
