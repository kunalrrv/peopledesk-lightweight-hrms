// ── AGENT-OWNED: business data-access ────────────────────────────────────────
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "./_core/db";
import {
  companies,
  employees,
  leads,
  leaveRequests,
  memberships,
  payments,
  payrollItems,
  payrollRuns,
  subscriptionEvents,
} from "../drizzle/schema";

export type Membership = typeof memberships.$inferSelect;
export type Company = typeof companies.$inferSelect;
export type Employee = typeof employees.$inferSelect;
export type PayrollRun = typeof payrollRuns.$inferSelect;
export type PayrollItem = typeof payrollItems.$inferSelect;
export type LeaveRequest = typeof leaveRequests.$inferSelect;
export type Payment = typeof payments.$inferSelect;

export const CURRENCIES = ["USD", "INR", "EUR", "GBP", "AUD", "CAD", "SGD", "AED"] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];

export function isCurrency(v: string): v is CurrencyCode {
  return (CURRENCIES as readonly string[]).includes(v);
}

export const PLANS = {
  starter: { name: "Starter", price: 2900, blurb: "Up to 10 employees, payroll, employee records." },
  growth: { name: "Growth", price: 5900, blurb: "Everything in Starter plus priority support and custom pay frequencies." },
} as const;
export type PlanKey = keyof typeof PLANS;

export function planPrice(plan: string): number {
  return PLANS[plan as PlanKey]?.price ?? PLANS.starter.price;
}

// ── Tenant resolution ────────────────────────────────────────────────────────
export async function getMembershipForUser(userId: string) {
  const [row] = await db
    .select({ membership: memberships, company: companies })
    .from(memberships)
    .innerJoin(companies, eq(companies.id, memberships.companyId))
    .where(eq(memberships.userId, userId))
    .limit(1);
  return row ?? null;
}

export async function getCompany(companyId: string) {
  const [row] = await db.select().from(companies).where(eq(companies.id, companyId)).limit(1);
  return row ?? null;
}

// ── Signup: create company workspace + HR admin membership ───────────────────
export async function createCompanyWorkspace(input: {
  userId: string;
  companyName: string;
  plan?: string;
}) {
  const plan = input.plan && input.plan in PLANS ? input.plan : "starter";
  const slugBase = input.companyName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "company";
  const slug = `${slugBase}-${crypto.randomUUID().slice(0, 6)}`;
  const periodEnd = new Date();
  periodEnd.setDate(periodEnd.getDate() + 30);

  const [company] = await db
    .insert(companies)
    .values({
      name: input.companyName,
      slug,
      plan,
      subscriptionStatus: "trialing",
      monthlyPrice: planPrice(plan),
      currentPeriodEnd: periodEnd,
    })
    .returning();

  await db.insert(memberships).values({
    userId: input.userId,
    companyId: company.id,
    role: "hr_admin",
  });

  await db.insert(subscriptionEvents).values({
    companyId: company.id,
    plan,
    status: "trialing",
    monthlyPrice: planPrice(plan),
    note: "Workspace created — 30-day trial started",
  });

  return company;
}

// ── Employees ────────────────────────────────────────────────────────────────
export async function listEmployees(companyId: string) {
  return db
    .select()
    .from(employees)
    .where(eq(employees.companyId, companyId))
    .orderBy(desc(employees.createdAt))
    .limit(200);
}

export async function getEmployee(companyId: string, id: string) {
  const [row] = await db
    .select()
    .from(employees)
    .where(and(eq(employees.id, id), eq(employees.companyId, companyId)))
    .limit(1);
  return row ?? null;
}

export type EmployeeInput = {
  fullName: string;
  email?: string | null;
  phone?: string | null;
  designation: string;
  department?: string | null;
  employmentType?: string;
  joinDate: string;
  salary: number;
  holidayPay: number;
  payFrequency?: string;
  bankAccount?: string | null;
  taxId?: string | null;
  status?: string;
  notes?: string | null;
};

export async function createEmployee(companyId: string, input: EmployeeInput) {
  const [row] = await db
    .insert(employees)
    .values({
      companyId,
      fullName: input.fullName,
      email: input.email ?? null,
      phone: input.phone ?? null,
      designation: input.designation,
      department: input.department ?? null,
      employmentType: input.employmentType ?? "full_time",
      joinDate: input.joinDate,
      salary: input.salary,
      holidayPay: input.holidayPay,
      payFrequency: input.payFrequency ?? "monthly",
      bankAccount: input.bankAccount ?? null,
      taxId: input.taxId ?? null,
      status: input.status ?? "active",
      notes: input.notes ?? null,
    })
    .returning();
  return row;
}

export async function updateEmployee(companyId: string, id: string, input: Partial<EmployeeInput>) {
  const [row] = await db
    .update(employees)
    .set({
      ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.designation !== undefined ? { designation: input.designation } : {}),
      ...(input.department !== undefined ? { department: input.department } : {}),
      ...(input.employmentType !== undefined ? { employmentType: input.employmentType } : {}),
      ...(input.joinDate !== undefined ? { joinDate: input.joinDate } : {}),
      ...(input.salary !== undefined ? { salary: input.salary } : {}),
      ...(input.holidayPay !== undefined ? { holidayPay: input.holidayPay } : {}),
      ...(input.payFrequency !== undefined ? { payFrequency: input.payFrequency } : {}),
      ...(input.bankAccount !== undefined ? { bankAccount: input.bankAccount } : {}),
      ...(input.taxId !== undefined ? { taxId: input.taxId } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
    })
    .where(and(eq(employees.id, id), eq(employees.companyId, companyId)))
    .returning();
  return row ?? null;
}

export async function deleteEmployee(companyId: string, id: string) {
  await db.delete(employees).where(and(eq(employees.id, id), eq(employees.companyId, companyId)));
  return { ok: true };
}

// ── Payroll ──────────────────────────────────────────────────────────────────
export async function listPayrollRuns(companyId: string) {
  return db
    .select()
    .from(payrollRuns)
    .where(eq(payrollRuns.companyId, companyId))
    .orderBy(desc(payrollRuns.createdAt))
    .limit(100);
}

export async function getPayrollRun(companyId: string, id: string) {
  const [run] = await db
    .select()
    .from(payrollRuns)
    .where(and(eq(payrollRuns.id, id), eq(payrollRuns.companyId, companyId)))
    .limit(1);
  if (!run) return null;
  const items = await db
    .select({
      item: payrollItems,
      employee: {
        id: employees.id,
        fullName: employees.fullName,
        designation: employees.designation,
        department: employees.department,
        payFrequency: employees.payFrequency,
      },
    })
    .from(payrollItems)
    .innerJoin(employees, eq(employees.id, payrollItems.employeeId))
    .where(eq(payrollItems.payrollRunId, run.id))
    .limit(200);
  return { run, items };
}

export async function getPayslip(companyId: string, runId: string, employeeId: string) {
  const [row] = await db
    .select({ item: payrollItems, run: payrollRuns, employee: employees })
    .from(payrollItems)
    .innerJoin(payrollRuns, eq(payrollRuns.id, payrollItems.payrollRunId))
    .innerJoin(employees, eq(employees.id, payrollItems.employeeId))
    .where(
      and(
        eq(payrollItems.payrollRunId, runId),
        eq(payrollItems.employeeId, employeeId),
        eq(payrollRuns.companyId, companyId),
        eq(employees.companyId, companyId),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function listPayslipsForEmployee(employeeId: string) {
  return db
    .select({ item: payrollItems, run: payrollRuns })
    .from(payrollItems)
    .innerJoin(payrollRuns, eq(payrollRuns.id, payrollItems.payrollRunId))
    .where(eq(payrollItems.employeeId, employeeId))
    .orderBy(desc(payrollRuns.createdAt))
    .limit(100);
}

export type PayrollFrequency = "monthly" | "biweekly" | "weekly";

/** Compute per-employee pay for a period based on frequency. */
export function computePay(emp: { salary: number; holidayPay: number; payFrequency: string }, frequency: PayrollFrequency) {
  // salary & holidayPay are stored as MONTHLY amounts (cents).
  const divisor = frequency === "weekly" ? 4 : frequency === "biweekly" ? 2 : 1;
  const basePay = Math.round(emp.salary / divisor);
  const holiday = Math.round(emp.holidayPay / divisor);
  const allowances = 0;
  const deductions = 0;
  const netPay = basePay + holiday + allowances - deductions;
  return { basePay, holidayPay: holiday, allowances, deductions, netPay };
}

export async function generatePayrollRun(input: {
  companyId: string;
  createdBy: string;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  payFrequency: PayrollFrequency;
}) {
  const staff = await db
    .select()
    .from(employees)
    .where(and(eq(employees.companyId, input.companyId), eq(employees.status, "active")))
    .limit(200);

  const rows = staff.map((emp) => {
    const pay = computePay(emp, input.payFrequency);
    return { emp, pay };
  });

  const grossTotal = rows.reduce((s, r) => s + r.pay.basePay + r.pay.holidayPay + r.pay.allowances, 0);
  const deductionsTotal = rows.reduce((s, r) => s + r.pay.deductions, 0);
  const netTotal = rows.reduce((s, r) => s + r.pay.netPay, 0);

  const [run] = await db
    .insert(payrollRuns)
    .values({
      companyId: input.companyId,
      periodLabel: input.periodLabel,
      periodStart: input.periodStart,
      periodEnd: input.periodEnd,
      payFrequency: input.payFrequency,
      status: "draft",
      grossTotal,
      deductionsTotal,
      netTotal,
      createdBy: input.createdBy,
    })
    .returning();

  if (rows.length > 0) {
    await db.insert(payrollItems).values(
      rows.map((r) => ({
        payrollRunId: run.id,
        employeeId: r.emp.id,
        basePay: r.pay.basePay,
        holidayPay: r.pay.holidayPay,
        allowances: r.pay.allowances,
        deductions: r.pay.deductions,
        netPay: r.pay.netPay,
      })),
    );
  }

  return run;
}

export async function finalizePayrollRun(companyId: string, id: string) {
  const [row] = await db
    .update(payrollRuns)
    .set({ status: "finalized" })
    .where(and(eq(payrollRuns.id, id), eq(payrollRuns.companyId, companyId)))
    .returning();
  return row ?? null;
}

// ── Subscription ─────────────────────────────────────────────────────────────
export async function changePlan(companyId: string, plan: string) {
  const price = planPrice(plan);
  const [row] = await db
    .update(companies)
    .set({ plan, monthlyPrice: price, subscriptionStatus: "active" })
    .where(eq(companies.id, companyId))
    .returning();
  if (row) {
    await db.insert(subscriptionEvents).values({
      companyId,
      plan,
      status: "active",
      monthlyPrice: price,
      note: `Switched to ${PLANS[plan as PlanKey]?.name ?? plan} plan`,
    });
  }
  return row ?? null;
}

export async function listSubscriptionEvents(companyId: string) {
  return db
    .select()
    .from(subscriptionEvents)
    .where(eq(subscriptionEvents.companyId, companyId))
    .orderBy(desc(subscriptionEvents.createdAt))
    .limit(50);
}

// ── Marketing leads (public chat widget) ─────────────────────────────────────
export async function createLead(input: {
  name: string;
  email: string;
  company?: string | null;
  topic: string;
  message?: string | null;
  preferredTime?: string | null;
}) {
  const [row] = await db.insert(leads).values(input).returning();
  return row;
}

// ── Company settings ─────────────────────────────────────────────────────────
export async function updateCompanySettings(
  companyId: string,
  input: { name?: string; currency?: string; logoKey?: string | null },
) {
  const [row] = await db
    .update(companies)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.currency !== undefined ? { currency: input.currency } : {}),
      ...(input.logoKey !== undefined ? { logoKey: input.logoKey } : {}),
    })
    .where(eq(companies.id, companyId))
    .returning();
  return row ?? null;
}

// ── Leave requests ───────────────────────────────────────────────────────────
export async function listLeaveRequests(companyId: string) {
  return db
    .select({
      leave: leaveRequests,
      employee: {
        id: employees.id,
        fullName: employees.fullName,
        designation: employees.designation,
        department: employees.department,
      },
    })
    .from(leaveRequests)
    .innerJoin(employees, eq(employees.id, leaveRequests.employeeId))
    .where(eq(leaveRequests.companyId, companyId))
    .orderBy(desc(leaveRequests.createdAt))
    .limit(200);
}

export async function listLeaveRequestsForEmployee(companyId: string, employeeId: string) {
  return db
    .select()
    .from(leaveRequests)
    .where(and(eq(leaveRequests.companyId, companyId), eq(leaveRequests.employeeId, employeeId)))
    .orderBy(desc(leaveRequests.createdAt))
    .limit(100);
}

export async function createLeaveRequest(input: {
  companyId: string;
  employeeId: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  days: number;
  reason?: string | null;
}) {
  const [row] = await db
    .insert(leaveRequests)
    .values({
      companyId: input.companyId,
      employeeId: input.employeeId,
      leaveType: input.leaveType,
      startDate: input.startDate,
      endDate: input.endDate,
      days: input.days,
      reason: input.reason ?? null,
    })
    .returning();
  return row;
}

export async function reviewLeaveRequest(input: {
  companyId: string;
  id: string;
  status: "approved" | "rejected";
  reviewedBy: string;
  reviewNote?: string | null;
}) {
  const [row] = await db
    .update(leaveRequests)
    .set({
      status: input.status,
      reviewedBy: input.reviewedBy,
      reviewedAt: new Date(),
      reviewNote: input.reviewNote ?? null,
    })
    .where(
      and(
        eq(leaveRequests.id, input.id),
        eq(leaveRequests.companyId, input.companyId),
        eq(leaveRequests.status, "pending"),
      ),
    )
    .returning();
  return row ?? null;
}

// ── Payments (Razorpay) ──────────────────────────────────────────────────────
export async function createPayment(input: {
  companyId: string;
  plan: string;
  amount: number;
  currency: string;
  razorpayOrderId: string;
}) {
  const [row] = await db.insert(payments).values(input).returning();
  return row;
}

export async function getPaymentByOrder(companyId: string, razorpayOrderId: string) {
  const [row] = await db
    .select()
    .from(payments)
    .where(and(eq(payments.companyId, companyId), eq(payments.razorpayOrderId, razorpayOrderId)))
    .limit(1);
  return row ?? null;
}

export async function markPaymentPaid(input: {
  companyId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
}) {
  const [row] = await db
    .update(payments)
    .set({ status: "paid", razorpayPaymentId: input.razorpayPaymentId })
    .where(
      and(
        eq(payments.companyId, input.companyId),
        eq(payments.razorpayOrderId, input.razorpayOrderId),
        eq(payments.status, "created"),
      ),
    )
    .returning();
  return row ?? null;
}

export async function listPayments(companyId: string) {
  return db
    .select()
    .from(payments)
    .where(eq(payments.companyId, companyId))
    .orderBy(desc(payments.createdAt))
    .limit(50);
}

/** Activate a paid plan and extend the billing period by one month. */
export async function activatePaidPlan(companyId: string, plan: string, note: string) {
  const price = planPrice(plan);
  const periodEnd = new Date();
  periodEnd.setDate(periodEnd.getDate() + 30);
  const [row] = await db
    .update(companies)
    .set({ plan, monthlyPrice: price, subscriptionStatus: "active", currentPeriodEnd: periodEnd })
    .where(eq(companies.id, companyId))
    .returning();
  if (row) {
    await db.insert(subscriptionEvents).values({
      companyId,
      plan,
      status: "active",
      monthlyPrice: price,
      note,
    });
  }
  return row ?? null;
}

// ── Team ─────────────────────────────────────────────────────────────────────
export async function listTeam(companyId: string) {
  return db
    .select({
      id: memberships.id,
      userId: memberships.userId,
      role: memberships.role,
      employeeId: memberships.employeeId,
      createdAt: memberships.createdAt,
      email: sql<string>`(select email from users where users.id = ${memberships.userId})`,
      name: sql<string | null>`(select name from users where users.id = ${memberships.userId})`,
    })
    .from(memberships)
    .where(eq(memberships.companyId, companyId))
    .limit(100);
}

export async function updateMemberRole(companyId: string, membershipId: string, role: string) {
  const [row] = await db
    .update(memberships)
    .set({ role })
    .where(and(eq(memberships.id, membershipId), eq(memberships.companyId, companyId)))
    .returning();
  return row ?? null;
}

export async function linkMemberToEmployee(companyId: string, membershipId: string, employeeId: string | null) {
  const [row] = await db
    .update(memberships)
    .set({ employeeId })
    .where(and(eq(memberships.id, membershipId), eq(memberships.companyId, companyId)))
    .returning();
  return row ?? null;
}

// ── Dashboard ────────────────────────────────────────────────────────────────
export async function getDashboard(companyId: string) {
  const [empCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(employees)
    .where(eq(employees.companyId, companyId));
  const [activeCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(employees)
    .where(and(eq(employees.companyId, companyId), eq(employees.status, "active")));
  const [runCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(payrollRuns)
    .where(eq(payrollRuns.companyId, companyId));
  const [lastRun] = await db
    .select()
    .from(payrollRuns)
    .where(eq(payrollRuns.companyId, companyId))
    .orderBy(desc(payrollRuns.createdAt))
    .limit(1);
  const [payrollTotal] = await db
    .select({ total: sql<number>`coalesce(sum(${payrollRuns.netTotal}), 0)::int` })
    .from(payrollRuns)
    .where(eq(payrollRuns.companyId, companyId));
  return {
    employeeCount: empCount?.count ?? 0,
    activeCount: activeCount?.count ?? 0,
    payrollRunCount: runCount?.count ?? 0,
    lastRun: lastRun ?? null,
    totalPaidOut: payrollTotal?.total ?? 0,
  };
}
