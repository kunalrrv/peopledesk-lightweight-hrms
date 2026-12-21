import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/_core/useAuth";
import { Check, Users, Wallet, ShieldCheck, Building2 } from "lucide-react";
import WhatsAppChat from "@/components/WhatsAppChat";

const FEATURES = [
  {
    icon: Users,
    title: "Employee records",
    body: "Designation, salary, holiday pay, pay frequency, bank and tax details — all in one clean profile.",
  },
  {
    icon: Wallet,
    title: "On-demand payroll",
    body: "Generate a payroll run whenever you need it. Monthly, bi-weekly or weekly — totals calculated automatically.",
  },
  {
    icon: ShieldCheck,
    title: "Roles & isolation",
    body: "Each company is its own workspace. HR admins manage; employees see only their own profile and payslips.",
  },
];

const PLANS = [
  {
    name: "Starter",
    price: "$29",
    blurb: "For small teams getting off spreadsheets.",
    features: ["Up to 10 employees", "Employee records", "On-demand payroll", "Monthly / weekly pay", "HR admin + employee roles"],
    highlight: false,
  },
  {
    name: "Growth",
    price: "$59",
    blurb: "For teams that want a little more room.",
    features: ["Everything in Starter", "Priority support", "Custom pay frequencies", "Subscription history", "Unlimited payroll runs"],
    highlight: true,
  },
];

export default function Home() {
  const { user } = useAuth();
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Building2 className="h-4 w-4" />
          </span>
          <span className="text-base font-semibold tracking-tight">PeopleDesk</span>
        </div>
        <div className="flex items-center gap-2">
          {user ? (
            <Button asChild>
              <Link to="/app">Open workspace</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link to="/login">Log in</Link>
              </Button>
              <Button asChild>
                <Link to="/signup">Start free trial</Link>
              </Button>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-6 pb-16 pt-12 md:pt-20">
          <div className="max-w-2xl">
            <p className="mb-4 inline-flex items-center rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              HR & payroll for teams under 10
            </p>
            <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight md:text-5xl">
              Payroll without the spreadsheet.
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
              PeopleDesk is a lightweight HRMS for small companies. Keep employee records, generate payroll on demand,
              and give every employee their own payslips — all in one calm workspace.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to="/signup">Create your workspace</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/login">Log in</Link>
              </Button>
            </div>
          </div>

          <div className="mt-16 grid gap-4 md:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="rounded-xl border border-border/70 bg-card p-6">
                  <span className="mb-4 flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                    <Icon className="h-4 w-4" />
                  </span>
                  <h3 className="text-base font-semibold">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="border-t border-border/70 bg-card/50">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <div className="mb-10 max-w-xl">
              <h2 className="text-2xl font-semibold tracking-tight">Simple monthly pricing</h2>
              <p className="mt-2 text-muted-foreground">Billed per company, per month. Start with a 30-day trial.</p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {PLANS.map((p) => (
                <div
                  key={p.name}
                  className={
                    p.highlight
                      ? "rounded-xl border-2 border-primary bg-card p-6"
                      : "rounded-xl border border-border/70 bg-card p-6"
                  }
                >
                  <div className="flex items-baseline justify-between">
                    <h3 className="text-lg font-semibold">{p.name}</h3>
                    {p.highlight && (
                      <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
                        Most popular
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{p.blurb}</p>
                  <p className="mt-4 text-3xl font-semibold">
                    {p.price}
                    <span className="text-sm font-normal text-muted-foreground"> / month</span>
                  </p>
                  <ul className="mt-5 space-y-2.5">
                    {p.features.map((f) => (
                      <li key={f} className="flex items-center gap-2 text-sm">
                        <Check className="h-4 w-4 text-primary" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Button asChild className="mt-6 w-full" variant={p.highlight ? "default" : "outline"}>
                    <Link to="/signup">Start with {p.name}</Link>
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6 text-sm text-muted-foreground">
          <span>PeopleDesk — HRMS for small teams</span>
          <span>© {new Date().getFullYear()}</span>
        </div>
      </footer>
      <WhatsAppChat />
    </div>
  );
}
