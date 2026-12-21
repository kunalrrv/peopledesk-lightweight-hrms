// Currency-aware money formatting. The active company currency is set by
// AppShell once the workspace loads; pages call money() as before.
let activeCurrency = "USD";

export function setCurrency(code: string | null | undefined) {
  if (code && /^[A-Z]{3}$/.test(code)) activeCurrency = code;
}

export function getCurrency(): string {
  return activeCurrency;
}

export function moneyIn(cents: number, currency: string): string {
  const n = (cents ?? 0) / 100;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(n);
  } catch {
    return `${currency} ${Math.round(n).toLocaleString("en-US")}`;
  }
}

export function money(cents: number): string {
  return moneyIn(cents, activeCurrency);
}

export function moneyExact(cents: number): string {
  const n = (cents ?? 0) / 100;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: activeCurrency,
      minimumFractionDigits: 2,
    }).format(n);
  } catch {
    return `${activeCurrency} ${n.toFixed(2)}`;
  }
}

export function dateLabel(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export const FREQUENCY_LABEL: Record<string, string> = {
  monthly: "Monthly",
  biweekly: "Bi-weekly",
  weekly: "Weekly",
};

export const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  on_leave: "On leave",
  inactive: "Inactive",
};

export const EMPLOYMENT_LABEL: Record<string, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
};

export const ROLE_LABEL: Record<string, string> = {
  hr_admin: "HR Admin",
  employee: "Employee",
};

export const SUB_STATUS_LABEL: Record<string, string> = {
  trialing: "Trialing",
  active: "Active",
  past_due: "Past due",
  canceled: "Canceled",
};

export const LEAVE_TYPE_LABEL: Record<string, string> = {
  annual: "Annual leave",
  sick: "Sick leave",
  unpaid: "Unpaid leave",
  other: "Other",
};

export const LEAVE_STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
};

export const CURRENCY_LABEL: Record<string, string> = {
  USD: "US Dollar (USD)",
  INR: "Indian Rupee (INR)",
  EUR: "Euro (EUR)",
  GBP: "British Pound (GBP)",
  AUD: "Australian Dollar (AUD)",
  CAD: "Canadian Dollar (CAD)",
  SGD: "Singapore Dollar (SGD)",
  AED: "UAE Dirham (AED)",
};
