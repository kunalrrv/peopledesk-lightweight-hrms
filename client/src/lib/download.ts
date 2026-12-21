// Trigger a browser download from a base64-encoded file returned by tRPC.
export function downloadBase64(filename: string, base64: string, mime = "application/pdf") {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Load Razorpay Checkout script once and resolve with the global constructor.
type RazorpayCtor = new (options: Record<string, unknown>) => { open: () => void; on: (event: string, cb: (payload: unknown) => void) => void };

export function loadRazorpay(): Promise<RazorpayCtor> {
  return new Promise((resolve, reject) => {
    const w = window as unknown as { Razorpay?: RazorpayCtor };
    if (w.Razorpay) {
      resolve(w.Razorpay);
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay="1"]');
    if (existing) {
      existing.addEventListener("load", () => {
        if (w.Razorpay) resolve(w.Razorpay);
        else reject(new Error("Razorpay Checkout failed to load."));
      });
      existing.addEventListener("error", () => reject(new Error("Razorpay Checkout failed to load.")));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.dataset.razorpay = "1";
    script.onload = () => {
      if (w.Razorpay) resolve(w.Razorpay);
      else reject(new Error("Razorpay Checkout failed to load."));
    };
    script.onerror = () => reject(new Error("Razorpay Checkout failed to load. Check your connection and try again."));
    document.body.appendChild(script);
  });
}
