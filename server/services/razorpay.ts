// Razorpay integration: create an order for a monthly plan and verify the
// payment signature returned by Razorpay Checkout.
//
// Secrets (set under Web Admin → Secrets, dev and prod separately):
//   RAZORPAY_KEY_ID      — public key id (also sent to the browser for Checkout)
//   RAZORPAY_KEY_SECRET  — secret used for Basic auth and HMAC verification
import { createHmac, timingSafeEqual } from "node:crypto";
import { outboundFetch } from "../_core/fetch";

// env is imported lazily: importing _core/env evaluates it and requires
// DATABASE_URL at module load, which would break unit tests that import the
// router without a database configured.
async function getEnv() {
  const mod = await import("../_core/env");
  return mod.env;
}

export class RazorpayNotConfiguredError extends Error {
  constructor() {
    super(
      "Razorpay is not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET under Web Admin → Secrets, then try again.",
    );
    this.name = "RazorpayNotConfiguredError";
  }
}

export class RazorpayError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RazorpayError";
  }
}

async function credentials(): Promise<{ keyId: string; keySecret: string }> {
  let keyId: string;
  let keySecret: string;
  try {
    const env = await getEnv();
    keyId = env.secret("RAZORPAY_KEY_ID");
    keySecret = env.secret("RAZORPAY_KEY_SECRET");
  } catch {
    throw new RazorpayNotConfiguredError();
  }
  return { keyId, keySecret };
}

export async function isRazorpayConfigured(): Promise<boolean> {
  try {
    await credentials();
    return true;
  } catch {
    return false;
  }
}

export async function razorpayKeyId(): Promise<string | null> {
  try {
    return (await credentials()).keyId;
  } catch {
    return null;
  }
}

export type RazorpayOrder = {
  id: string;
  amount: number;
  currency: string;
  status: string;
};

/** Create a Razorpay order. `amount` is in the smallest currency unit (cents). */
export async function createRazorpayOrder(input: {
  amount: number;
  currency: string;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrder> {
  const { keyId, keySecret } = await credentials();
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  let res: Response;
  try {
    res = await outboundFetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: input.amount,
        currency: input.currency,
        receipt: input.receipt,
        notes: input.notes ?? {},
      }),
      timeoutMs: 15_000,
    });
  } catch {
    throw new RazorpayError("Could not reach Razorpay. Please try again.");
  }
  const body = (await res.json().catch(() => null)) as
    | (RazorpayOrder & { error?: { description?: string } })
    | null;
  if (!res.ok || !body?.id) {
    const detail = body?.error?.description;
    throw new RazorpayError(detail ? `Razorpay: ${detail}` : "Razorpay could not create the order.");
  }
  return { id: body.id, amount: body.amount, currency: body.currency, status: body.status };
}

/** Verify the Checkout signature: HMAC-SHA256(order_id|payment_id, key_secret). */
export async function verifyRazorpaySignature(input: {
  orderId: string;
  paymentId: string;
  signature: string;
}): Promise<boolean> {
  let keySecret: string;
  try {
    keySecret = (await credentials()).keySecret;
  } catch {
    return false;
  }
  const expected = createHmac("sha256", keySecret)
    .update(`${input.orderId}|${input.paymentId}`)
    .digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(input.signature, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
