// Minimal, dependency-free payslip PDF generator (single page, Helvetica).
// Text is encoded as WinAnsi; currency is shown as a code prefix (e.g. "INR 1,234.00")
// so no glyph outside the standard font set is needed.

export type PayslipPdfInput = {
  companyName: string;
  currency: string;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  payFrequency: string;
  status: string;
  employee: {
    fullName: string;
    designation: string;
    department: string | null;
    email: string | null;
    joinDate: string;
    bankAccount: string | null;
    taxId: string | null;
  };
  item: {
    basePay: number;
    holidayPay: number;
    allowances: number;
    deductions: number;
    netPay: number;
  };
  generatedAt: Date;
};

function esc(s: string): string {
  return s
    .replace(/[^\x20-\x7e]/g, "?")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function fmt(amountCents: number, currency: string): string {
  const n = (amountCents ?? 0) / 100;
  const num = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  return `${currency} ${num}`;
}

function dateStr(v: string | Date): string {
  const d = typeof v === "string" ? new Date(v) : v;
  if (Number.isNaN(d.getTime())) return String(v);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export function buildPayslipPdf(input: PayslipPdfInput): Buffer {
  const W = 595; // A4 width in points
  const H = 842;
  const ops: string[] = [];

  const text = (x: number, y: number, s: string, size = 10, bold = false, gray = 0) => {
    ops.push(
      `BT /${bold ? "F2" : "F1"} ${size} Tf ${gray} g 1 0 0 1 ${x} ${H - y} Tm (${esc(s)}) Tj ET`,
    );
  };
  const line = (x1: number, y1: number, x2: number, y2: number, width = 0.6, gray = 0.8) => {
    ops.push(`${gray} G ${width} w ${x1} ${H - y1} m ${x2} ${H - y2} l S`);
  };
  const rect = (x: number, y: number, w: number, h: number, gray = 0.95) => {
    ops.push(`${gray} g ${x} ${H - y - h} ${w} ${h} re f`);
  };

  const M = 48;
  const R = W - M;

  // Header band
  rect(M, 40, R - M, 64, 0.96);
  text(M + 16, 66, input.companyName, 16, true);
  text(M + 16, 86, "PAYSLIP", 10, true, 0.35);
  text(R - 200, 66, input.periodLabel, 12, true);
  text(R - 200, 86, `${dateStr(input.periodStart)} - ${dateStr(input.periodEnd)}`, 9, false, 0.35);

  // Employee block
  let y = 140;
  text(M, y, "EMPLOYEE", 8, true, 0.45);
  y += 18;
  text(M, y, input.employee.fullName, 12, true);
  y += 16;
  text(M, y, input.employee.designation + (input.employee.department ? ` · ${input.employee.department}` : ""), 10, false, 0.3);
  y += 15;
  if (input.employee.email) {
    text(M, y, input.employee.email, 9, false, 0.4);
    y += 14;
  }
  text(M, y, `Joined ${dateStr(input.employee.joinDate)}`, 9, false, 0.4);

  // Right column: pay details
  let ry = 140;
  text(R - 200, ry, "PAY DETAILS", 8, true, 0.45);
  ry += 18;
  text(R - 200, ry, `Frequency: ${input.payFrequency}`, 9, false, 0.3);
  ry += 14;
  text(R - 200, ry, `Status: ${input.status}`, 9, false, 0.3);
  ry += 14;
  if (input.employee.bankAccount) {
    text(R - 200, ry, `Bank: ${input.employee.bankAccount}`, 9, false, 0.3);
    ry += 14;
  }
  if (input.employee.taxId) {
    text(R - 200, ry, `Tax ID: ${input.employee.taxId}`, 9, false, 0.3);
  }

  // Earnings / deductions table
  y = 250;
  line(M, y, R, y, 1, 0.2);
  y += 20;
  text(M, y, "EARNINGS", 8, true, 0.45);
  text(R - 120, y, "AMOUNT", 8, true, 0.45);
  y += 10;
  line(M, y, R, y, 0.5, 0.8);
  y += 22;

  const rows: [string, number][] = [
    ["Base pay", input.item.basePay],
    ["Holiday pay", input.item.holidayPay],
    ["Allowances", input.item.allowances],
  ];
  for (const [label, amt] of rows) {
    text(M, y, label, 10);
    text(R - 120, y, fmt(amt, input.currency), 10);
    y += 20;
  }
  y += 4;
  line(M, y, R, y, 0.5, 0.8);
  y += 20;
  text(M, y, "Gross pay", 10, true);
  text(R - 120, y, fmt(input.item.basePay + input.item.holidayPay + input.item.allowances, input.currency), 10, true);
  y += 24;
  text(M, y, "Deductions", 10);
  text(R - 120, y, `- ${fmt(input.item.deductions, input.currency)}`, 10);
  y += 16;
  line(M, y, R, y, 0.5, 0.8);
  y += 26;

  // Net pay highlight
  rect(M, y - 16, R - M, 40, 0.93);
  text(M + 14, y + 8, "NET PAY", 11, true);
  text(R - 160, y + 8, fmt(input.item.netPay, input.currency), 14, true);

  // Footer
  text(M, H - 60, `Generated ${dateStr(input.generatedAt)} · ${input.companyName}`, 8, false, 0.5);
  text(M, H - 46, "This payslip is a record of payroll calculated in PeopleDesk.", 8, false, 0.5);

  const content = ops.join("\n");
  const objects: string[] = [];
  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  objects.push("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  objects.push(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
  );
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  objects.push(`<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`);

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((obj, i) => {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const xrefOffset = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}
