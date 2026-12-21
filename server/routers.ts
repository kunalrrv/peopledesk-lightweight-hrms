// ── AGENT-OWNED: tRPC API surface ────────────────────────────────────────────
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, protectedProcedure } from "./_core/trpc";
import { authProvider, registerLocalUser, AuthError, EmailTakenError } from "./_core/auth";
import * as q from "./db";
import {
  createRazorpayOrder,
  isRazorpayConfigured,
  razorpayKeyId,
  RazorpayError,
  RazorpayNotConfiguredError,
  verifyRazorpaySignature,
} from "./services/razorpay";
import { buildPayslipPdf } from "./services/payslip-pdf";
import { storageCommit, storagePutUrl, StorageError } from "./_core/storage";

// Tenant middleware: resolves the caller's company + role from memberships.
const tenantProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  const m = await q.getMembershipForUser(ctx.user.id);
  if (!m) {
    throw new TRPCError({ code: "FORBIDDEN", message: "No company workspace is linked to this account." });
  }
  return next({ ctx: { ...ctx, membership: m.membership, company: m.company } });
});

// HR admin only (within the tenant).
const hrProcedure = tenantProcedure.use(({ ctx, next }) => {
  if (ctx.membership.role !== "hr_admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Only HR admins can do that." });
  }
  return next({ ctx });
});

const authRouter = router({
  me: publicProcedure.query(({ ctx }) => ctx.user),

  signup: publicProcedure
    .input(
      z.object({
        email: z.email(),
        password: z.string().min(8).max(200),
        name: z.string().max(120).optional(),
        companyName: z.string().max(120).optional(),
        plan: z.enum(["starter", "growth"]).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        const companyName = (input.companyName ?? "").trim();
        if (!companyName) throw new TRPCError({ code: "BAD_REQUEST", message: "Company name is required." });
        const user = await registerLocalUser(input.email, input.password, input.name);
        await q.createCompanyWorkspace({
          userId: user.id,
          companyName,
          plan: input.plan,
        });
        await authProvider().login(ctx.c, input.email, input.password);
        return user;
      } catch (e: unknown) {
        if (e instanceof EmailTakenError) throw new TRPCError({ code: "CONFLICT", message: e.message });
        throw e;
      }
    }),

  login: publicProcedure
    .input(z.object({ email: z.email(), password: z.string().max(200) }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await authProvider().login(ctx.c, input.email, input.password);
      } catch (e) {
        if (e instanceof AuthError) throw new TRPCError({ code: "UNAUTHORIZED", message: e.message });
        throw e;
      }
    }),

  logout: publicProcedure.mutation(async ({ ctx }) => {
    await authProvider().logout(ctx.c);
    return { ok: true };
  }),
});

const employeeInput = z.object({
  fullName: z.string().min(1).max(120),
  email: z.string().max(200).optional().nullable(),
  phone: z.string().max(40).optional().nullable(),
  designation: z.string().min(1).max(120),
  department: z.string().max(120).optional().nullable(),
  employmentType: z.enum(["full_time", "part_time", "contract"]).optional(),
  joinDate: z.string().min(1).max(20),
  salary: z.number().int().min(0).max(100_000_000),
  holidayPay: z.number().int().min(0).max(100_000_000),
  payFrequency: z.enum(["monthly", "biweekly", "weekly"]).optional(),
  bankAccount: z.string().max(60).optional().nullable(),
  taxId: z.string().max(60).optional().nullable(),
  status: z.enum(["active", "on_leave", "inactive"]).optional(),
  notes: z.string().max(2000).optional().nullable(),
});

const employeesRouter = router({
  list: hrProcedure.query(({ ctx }) => q.listEmployees(ctx.company.id)),

  get: tenantProcedure
    .input(z.object({ id: z.uuid() }))
    .query(async ({ ctx, input }) => {
      if (ctx.membership.role !== "hr_admin" && ctx.membership.employeeId !== input.id) {
        throw new TRPCError({ code: "FORBIDDEN", message: "You can only view your own employee record." });
      }
      const emp = await q.getEmployee(ctx.company.id, input.id);
      if (!emp) throw new TRPCError({ code: "NOT_FOUND", message: "Employee not found." });
      return emp;
    }),

  create: hrProcedure.input(employeeInput).mutation(({ ctx, input }) => q.createEmployee(ctx.company.id, input)),

  update: hrProcedure
    .input(z.object({ id: z.uuid(), data: employeeInput.partial() }))
    .mutation(async ({ ctx, input }) => {
      const row = await q.updateEmployee(ctx.company.id, input.id, input.data);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Employee not found." });
      return row;
    }),

  remove: hrProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(({ ctx, input }) => q.deleteEmployee(ctx.company.id, input.id)),
});

const payrollRouter = router({
  list: tenantProcedure.query(({ ctx }) => q.listPayrollRuns(ctx.company.id)),

  get: tenantProcedure
    .input(z.object({ id: z.uuid() }))
    .query(async ({ ctx, input }) => {
      const res = await q.getPayrollRun(ctx.company.id, input.id);
      if (!res) throw new TRPCError({ code: "NOT_FOUND", message: "Payroll run not found." });
      return res;
    }),

  generate: hrProcedure
    .input(
      z.object({
        periodLabel: z.string().min(1).max(80),
        periodStart: z.string().min(1).max(20),
        periodEnd: z.string().min(1).max(20),
        payFrequency: z.enum(["monthly", "biweekly", "weekly"]),
      }),
    )
    .mutation(({ ctx, input }) =>
      q.generatePayrollRun({
        companyId: ctx.company.id,
        createdBy: ctx.user.id,
        ...input,
      }),
    ),

  finalize: hrProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(async ({ ctx, input }) => {
      const row = await q.finalizePayrollRun(ctx.company.id, input.id);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Payroll run not found." });
      return row;
    }),
});

const subscriptionRouter = router({
  get: tenantProcedure.query(async ({ ctx }) => {
    const events = await q.listSubscriptionEvents(ctx.company.id);
    return { company: ctx.company, events, plans: q.PLANS };
  }),

  changePlan: hrProcedure
    .input(z.object({ plan: z.enum(["starter", "growth"]) }))
    .mutation(async ({ ctx, input }) => {
      const row = await q.changePlan(ctx.company.id, input.plan);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Company not found." });
      return row;
    }),
});

const settingsRouter = router({
  get: tenantProcedure.query(({ ctx }) => ({
    company: ctx.company,
    currencies: q.CURRENCIES,
  })),

  update: hrProcedure
    .input(
      z.object({
        name: z.string().min(1).max(120).optional(),
        currency: z.string().max(3).optional(),
        logoKey: z.string().max(300).nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.currency !== undefined && !q.isCurrency(input.currency)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Unsupported currency." });
      }
      const row = await q.updateCompanySettings(ctx.company.id, {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.currency !== undefined ? { currency: input.currency } : {}),
        ...(input.logoKey !== undefined ? { logoKey: input.logoKey } : {}),
      });
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Company not found." });
      return row;
    }),

  logoUploadUrl: hrProcedure
    .input(z.object({ contentType: z.enum(["image/png", "image/jpeg", "image/webp", "image/gif"]), name: z.string().max(120) }))
    .mutation(async ({ ctx, input }) => {
      const safe = input.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "logo";
      const key = `logos/${ctx.company.id}/${crypto.randomUUID()}-${safe}`;
      try {
        const { uploadUrl } = await storagePutUrl(key, input.contentType, { ownerId: ctx.user.id });
        return { uploadUrl, key };
      } catch (e: unknown) {
        if (e instanceof StorageError) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Could not start the logo upload. Please try again." });
        }
        throw e;
      }
    }),

  commitLogo: hrProcedure
    .input(z.object({ key: z.string().min(1).max(300), name: z.string().max(120) }))
    .mutation(async ({ ctx, input }) => {
      if (!input.key.startsWith(`logos/${ctx.company.id}/`)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Invalid logo key." });
      }
      try {
        await storageCommit(input.key, { ownerId: ctx.user.id, name: input.name });
      } catch (e: unknown) {
        if (e instanceof StorageError) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "The logo upload did not complete. Please try again." });
        }
        throw e;
      }
      const row = await q.updateCompanySettings(ctx.company.id, { logoKey: input.key });
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Company not found." });
      return row;
    }),
});

const leaveInput = z.object({
  leaveType: z.enum(["annual", "sick", "unpaid", "other"]),
  startDate: z.string().min(1).max(20),
  endDate: z.string().min(1).max(20),
  reason: z.string().max(1000).optional().nullable(),
});

function countDays(start: string, end: string): number {
  const a = new Date(`${start}T00:00:00Z`).getTime();
  const b = new Date(`${end}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return 0;
  return Math.round((b - a) / 86_400_000) + 1;
}

const leavesRouter = router({
  list: hrProcedure.query(({ ctx }) => q.listLeaveRequests(ctx.company.id)),

  mine: tenantProcedure.query(async ({ ctx }) => {
    if (!ctx.membership.employeeId) return [];
    return q.listLeaveRequestsForEmployee(ctx.company.id, ctx.membership.employeeId);
  }),

  request: tenantProcedure.input(leaveInput).mutation(async ({ ctx, input }) => {
    if (!ctx.membership.employeeId) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Your account is not linked to an employee record yet. Ask your HR admin to link it.",
      });
    }
    const days = countDays(input.startDate, input.endDate);
    if (days <= 0) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "End date must be on or after the start date." });
    }
    if (days > 366) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "A leave request cannot exceed 366 days." });
    }
    return q.createLeaveRequest({
      companyId: ctx.company.id,
      employeeId: ctx.membership.employeeId,
      leaveType: input.leaveType,
      startDate: input.startDate,
      endDate: input.endDate,
      days,
      reason: input.reason ?? null,
    });
  }),

  review: hrProcedure
    .input(
      z.object({
        id: z.uuid(),
        status: z.enum(["approved", "rejected"]),
        reviewNote: z.string().max(500).optional().nullable(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const row = await q.reviewLeaveRequest({
        companyId: ctx.company.id,
        id: input.id,
        status: input.status,
        reviewedBy: ctx.user.id,
        reviewNote: input.reviewNote ?? null,
      });
      if (!row) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Leave request not found or already reviewed." });
      }
      return row;
    }),
});

const paymentsRouter = router({
  status: tenantProcedure.query(async ({ ctx }) => ({
    configured: await isRazorpayConfigured(),
    keyId: await razorpayKeyId(),
    currency: ctx.company.currency,
  })),

  list: hrProcedure.query(({ ctx }) => q.listPayments(ctx.company.id)),

  createOrder: hrProcedure
    .input(z.object({ plan: z.enum(["starter", "growth"]) }))
    .mutation(async ({ ctx, input }) => {
      const amount = q.planPrice(input.plan);
      const currency = ctx.company.currency;
      try {
        const order = await createRazorpayOrder({
          amount,
          currency,
          receipt: `sub_${ctx.company.id.slice(0, 8)}_${Date.now()}`,
          notes: { companyId: ctx.company.id, plan: input.plan },
        });
        await q.createPayment({
          companyId: ctx.company.id,
          plan: input.plan,
          amount,
          currency,
          razorpayOrderId: order.id,
        });
        return {
          orderId: order.id,
          amount: order.amount,
          currency: order.currency,
          keyId: await razorpayKeyId(),
          plan: input.plan,
          companyName: ctx.company.name,
        };
      } catch (e: unknown) {
        if (e instanceof RazorpayNotConfiguredError) {
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: e.message });
        }
        if (e instanceof RazorpayError) {
          throw new TRPCError({ code: "BAD_GATEWAY", message: e.message });
        }
        throw e;
      }
    }),

  verify: hrProcedure
    .input(
      z.object({
        plan: z.enum(["starter", "growth"]),
        razorpayOrderId: z.string().min(1).max(120),
        razorpayPaymentId: z.string().min(1).max(120),
        razorpaySignature: z.string().min(1).max(256),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const payment = await q.getPaymentByOrder(ctx.company.id, input.razorpayOrderId);
      if (!payment) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Payment order not found." });
      }
      if (payment.plan !== input.plan) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Plan does not match the order." });
      }
      const ok = await verifyRazorpaySignature({
        orderId: input.razorpayOrderId,
        paymentId: input.razorpayPaymentId,
        signature: input.razorpaySignature,
      });
      if (!ok) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Payment signature could not be verified." });
      }
      const paid = await q.markPaymentPaid({
        companyId: ctx.company.id,
        razorpayOrderId: input.razorpayOrderId,
        razorpayPaymentId: input.razorpayPaymentId,
      });
      if (!paid) {
        // Already processed — return the current company state without double-extending.
        const company = await q.getCompany(ctx.company.id);
        return { company, alreadyProcessed: true };
      }
      const company = await q.activatePaidPlan(
        ctx.company.id,
        input.plan,
        `Paid via Razorpay (${input.razorpayPaymentId})`,
      );
      return { company, alreadyProcessed: false };
    }),
});

const payslipsRouter = router({
  pdf: tenantProcedure
    .input(z.object({ runId: z.uuid(), employeeId: z.uuid().optional() }))
    .mutation(async ({ ctx, input }) => {
      const employeeId = input.employeeId ?? ctx.membership.employeeId;
      if (!employeeId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "No employee record is linked to your account." });
      }
      if (ctx.membership.role !== "hr_admin" && ctx.membership.employeeId !== employeeId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "You can only download your own payslip." });
      }
      const slip = await q.getPayslip(ctx.company.id, input.runId, employeeId);
      if (!slip) throw new TRPCError({ code: "NOT_FOUND", message: "Payslip not found." });
      const pdf = buildPayslipPdf({
        companyName: ctx.company.name,
        currency: ctx.company.currency,
        periodLabel: slip.run.periodLabel,
        periodStart: slip.run.periodStart,
        periodEnd: slip.run.periodEnd,
        payFrequency: slip.run.payFrequency,
        status: slip.run.status,
        employee: {
          fullName: slip.employee.fullName,
          designation: slip.employee.designation,
          department: slip.employee.department,
          email: slip.employee.email,
          joinDate: slip.employee.joinDate,
          bankAccount: slip.employee.bankAccount,
          taxId: slip.employee.taxId,
        },
        item: {
          basePay: slip.item.basePay,
          holidayPay: slip.item.holidayPay,
          allowances: slip.item.allowances,
          deductions: slip.item.deductions,
          netPay: slip.item.netPay,
        },
        generatedAt: new Date(),
      });
      const safeName = slip.employee.fullName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
      const safePeriod = slip.run.periodLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
      return {
        filename: `payslip-${safeName}-${safePeriod}.pdf`,
        base64: pdf.toString("base64"),
      };
    }),
});

const leadsRouter = router({
  create: publicProcedure
    .input(
      z.object({
        name: z.string().min(1).max(120),
        email: z.string().email().max(200),
        company: z.string().max(120).optional().nullable(),
        topic: z.enum(["general", "demo", "pricing", "setup"]).default("general"),
        message: z.string().max(2000).optional().nullable(),
        preferredTime: z.string().max(200).optional().nullable(),
      }),
    )
    .mutation(async ({ input }) => {
      const row = await q.createLead({
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        company: input.company?.trim() || null,
        topic: input.topic,
        message: input.message?.trim() || null,
        preferredTime: input.preferredTime?.trim() || null,
      });
      return { id: row.id };
    }),
});

const teamRouter = router({
  list: hrProcedure.query(({ ctx }) => q.listTeam(ctx.company.id)),

  setRole: hrProcedure
    .input(z.object({ membershipId: z.uuid(), role: z.enum(["hr_admin", "employee"]) }))
    .mutation(async ({ ctx, input }) => {
      const row = await q.updateMemberRole(ctx.company.id, input.membershipId, input.role);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Member not found." });
      return row;
    }),

  linkEmployee: hrProcedure
    .input(z.object({ membershipId: z.uuid(), employeeId: z.uuid().nullable() }))
    .mutation(async ({ ctx, input }) => {
      const row = await q.linkMemberToEmployee(ctx.company.id, input.membershipId, input.employeeId);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Member not found." });
      return row;
    }),
});

const meRouter = router({
  overview: tenantProcedure.query(async ({ ctx }) => {
    const emp = ctx.membership.employeeId
      ? await q.getEmployee(ctx.company.id, ctx.membership.employeeId)
      : null;
    const payslips = emp ? await q.listPayslipsForEmployee(emp.id) : [];
    return {
      membership: ctx.membership,
      company: ctx.company,
      employee: emp,
      payslips,
    };
  }),
});

const dashboardRouter = router({
  overview: tenantProcedure.query(async ({ ctx }) => {
    const stats = await q.getDashboard(ctx.company.id);
    return {
      ...stats,
      company: ctx.company,
      membership: ctx.membership,
    };
  }),
});

export const appRouter = router({
  auth: authRouter,
  employees: employeesRouter,
  payroll: payrollRouter,
  subscription: subscriptionRouter,
  team: teamRouter,
  settings: settingsRouter,
  leaves: leavesRouter,
  payments: paymentsRouter,
  payslips: payslipsRouter,
  leads: leadsRouter,
  me: meRouter,
  dashboard: dashboardRouter,
});

export type AppRouter = typeof appRouter;
