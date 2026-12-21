// Seed script — DEV database only. Creates two sample companies with HR admin
// and employee accounts, employee records, and payroll history.
import "dotenv/config";
import pg from "pg";
import { hash } from "bcryptjs";

const url = process.env.DATABASE_URL!;
const client = new pg.Client({ connectionString: url });

const PASSWORD = "Password123!";

type EmpSeed = {
  fullName: string;
  email: string;
  phone: string;
  designation: string;
  department: string;
  employmentType: string;
  joinDate: string;
  salary: number; // cents
  holidayPay: number;
  payFrequency: string;
  bankAccount: string;
  taxId: string;
  status: string;
  notes?: string;
};

const COMPANIES: {
  name: string;
  slug: string;
  plan: string;
  status: string;
  price: number;
  hr: { email: string; name: string };
  employees: EmpSeed[];
  payroll: { label: string; start: string; end: string; freq: string; status: string }[];
}[] = [
  {
    name: "Northwind Studio",
    slug: "northwind-studio",
    plan: "growth",
    status: "active",
    price: 5900,
    hr: { email: "hr@northwind.test", name: "Priya Sharma" },
    employees: [
      {
        fullName: "Priya Sharma",
        email: "hr@northwind.test",
        phone: "+1 415 555 0101",
        designation: "HR Manager",
        department: "People",
        employmentType: "full_time",
        joinDate: "2023-02-14",
        salary: 620000,
        holidayPay: 25000,
        payFrequency: "monthly",
        bankAccount: "**** 4821",
        taxId: "TIN-88-1029",
        status: "active",
        notes: "Workspace admin.",
      },
      {
        fullName: "Daniel Okafor",
        email: "daniel@northwind.test",
        phone: "+1 415 555 0102",
        designation: "Senior Product Designer",
        department: "Design",
        employmentType: "full_time",
        joinDate: "2024-04-01",
        salary: 540000,
        holidayPay: 20000,
        payFrequency: "monthly",
        bankAccount: "**** 7734",
        taxId: "TIN-88-2210",
        status: "active",
      },
      {
        fullName: "Mei Lin",
        email: "mei@northwind.test",
        phone: "+1 415 555 0103",
        designation: "Frontend Engineer",
        department: "Engineering",
        employmentType: "full_time",
        joinDate: "2024-09-16",
        salary: 580000,
        holidayPay: 22000,
        payFrequency: "biweekly",
        bankAccount: "**** 1190",
        taxId: "TIN-88-3341",
        status: "active",
      },
      {
        fullName: "Tomás Rivera",
        email: "tomas@northwind.test",
        phone: "+1 415 555 0104",
        designation: "Operations Associate",
        department: "Operations",
        employmentType: "part_time",
        joinDate: "2025-01-20",
        salary: 280000,
        holidayPay: 10000,
        payFrequency: "weekly",
        bankAccount: "**** 5562",
        taxId: "TIN-88-4452",
        status: "on_leave",
        notes: "On parental leave until March.",
      },
    ],
    payroll: [
      { label: "October 2026", start: "2026-10-01", end: "2026-10-31", freq: "monthly", status: "finalized" },
      { label: "November 2026", start: "2026-11-01", end: "2026-11-30", freq: "monthly", status: "finalized" },
      { label: "December 2026", start: "2026-12-01", end: "2026-12-31", freq: "monthly", status: "draft" },
    ],
  },
  {
    name: "Cedar & Co.",
    slug: "cedar-and-co",
    plan: "starter",
    status: "trialing",
    price: 2900,
    hr: { email: "hr@cedar.test", name: "Aisha Bello" },
    employees: [
      {
        fullName: "Aisha Bello",
        email: "hr@cedar.test",
        phone: "+1 212 555 0201",
        designation: "Founder & HR Lead",
        department: "Leadership",
        employmentType: "full_time",
        joinDate: "2022-06-01",
        salary: 700000,
        holidayPay: 30000,
        payFrequency: "monthly",
        bankAccount: "**** 9001",
        taxId: "TIN-77-1001",
        status: "active",
      },
      {
        fullName: "Jonas Weber",
        email: "jonas@cedar.test",
        phone: "+1 212 555 0202",
        designation: "Account Manager",
        department: "Sales",
        employmentType: "full_time",
        joinDate: "2024-03-11",
        salary: 460000,
        holidayPay: 18000,
        payFrequency: "monthly",
        bankAccount: "**** 9002",
        taxId: "TIN-77-1002",
        status: "active",
      },
      {
        fullName: "Sofia Rossi",
        email: "sofia@cedar.test",
        phone: "+1 212 555 0203",
        designation: "Content Strategist",
        department: "Marketing",
        employmentType: "contract",
        joinDate: "2025-05-05",
        salary: 380000,
        holidayPay: 0,
        payFrequency: "biweekly",
        bankAccount: "**** 9003",
        taxId: "TIN-77-1003",
        status: "active",
      },
    ],
    payroll: [
      { label: "November 2026", start: "2026-11-01", end: "2026-11-30", freq: "monthly", status: "finalized" },
    ],
  },
];

async function main() {
  await client.connect();
  const pwHash = await hash(PASSWORD, 10);

  for (const c of COMPANIES) {
    const existing = await client.query("select id from companies where slug = $1", [c.slug]);
    if (existing.rows.length > 0) {
      console.log(`skip ${c.name} (already seeded)`);
      continue;
    }

    const periodEnd = new Date();
    periodEnd.setDate(periodEnd.getDate() + 30);

    const co = await client.query(
      `insert into companies (name, slug, plan, subscription_status, monthly_price, current_period_end)
       values ($1,$2,$3,$4,$5,$6) returning id`,
      [c.name, c.slug, c.plan, c.status, c.price, periodEnd],
    );
    const companyId = co.rows[0].id as string;

    await client.query(
      `insert into subscription_events (company_id, plan, status, monthly_price, note)
       values ($1,$2,$3,$4,$5)`,
      [companyId, c.plan, c.status, c.price, "Sample workspace seeded"],
    );

    // HR admin user
    const hrUser = await client.query(
      `insert into users (email, password_hash, name) values ($1,$2,$3)
       on conflict (email) do update set name = excluded.name returning id`,
      [c.hr.email, pwHash, c.hr.name],
    );
    const hrUserId = hrUser.rows[0].id as string;

    // Employees
    const empIds: { id: string; salary: number; holidayPay: number }[] = [];
    for (const e of c.employees) {
      const r = await client.query(
        `insert into employees
          (company_id, full_name, email, phone, designation, department, employment_type, join_date,
           salary, holiday_pay, pay_frequency, bank_account, tax_id, status, notes)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) returning id`,
        [
          companyId,
          e.fullName,
          e.email,
          e.phone,
          e.designation,
          e.department,
          e.employmentType,
          e.joinDate,
          e.salary,
          e.holidayPay,
          e.payFrequency,
          e.bankAccount,
          e.taxId,
          e.status,
          e.notes ?? null,
        ],
      );
      empIds.push({ id: r.rows[0].id, salary: e.salary, holidayPay: e.holidayPay });
    }

    // HR membership linked to first employee
    await client.query(
      `insert into memberships (user_id, company_id, role, employee_id) values ($1,$2,'hr_admin',$3)
       on conflict (user_id, company_id) do nothing`,
      [hrUserId, companyId, empIds[0].id],
    );

    // Employee account for the second employee (if present)
    if (c.employees[1]) {
      const e2 = c.employees[1];
      const empUser = await client.query(
        `insert into users (email, password_hash, name) values ($1,$2,$3)
         on conflict (email) do update set name = excluded.name returning id`,
        [e2.email, pwHash, e2.fullName],
      );
      await client.query(
        `insert into memberships (user_id, company_id, role, employee_id) values ($1,$2,'employee',$3)
         on conflict (user_id, company_id) do nothing`,
        [empUser.rows[0].id, companyId, empIds[1].id],
      );
    }

    // Payroll runs
    for (const p of c.payroll) {
      const divisor = p.freq === "weekly" ? 4 : p.freq === "biweekly" ? 2 : 1;
      const active = c.employees
        .map((e, i) => ({ e, id: empIds[i].id }))
        .filter(({ e }) => e.status === "active");
      const items = active.map(({ e, id }) => {
        const basePay = Math.round(e.salary / divisor);
        const holidayPay = Math.round(e.holidayPay / divisor);
        return { id, basePay, holidayPay, netPay: basePay + holidayPay };
      });
      const gross = items.reduce((s, i) => s + i.basePay + i.holidayPay, 0);
      const net = items.reduce((s, i) => s + i.netPay, 0);
      const run = await client.query(
        `insert into payroll_runs
          (company_id, period_label, period_start, period_end, pay_frequency, status,
           gross_total, deductions_total, net_total, created_by)
         values ($1,$2,$3,$4,$5,$6,$7,0,$8,$9) returning id`,
        [companyId, p.label, p.start, p.end, p.freq, p.status, gross, net, hrUserId],
      );
      for (const it of items) {
        await client.query(
          `insert into payroll_items (payroll_run_id, employee_id, base_pay, holiday_pay, allowances, deductions, net_pay)
           values ($1,$2,$3,$4,0,0,$5)`,
          [run.rows[0].id, it.id, it.basePay, it.holidayPay, it.netPay],
        );
      }
    }

    console.log(`seeded ${c.name}`);
  }

  await client.end();
  console.log("done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
