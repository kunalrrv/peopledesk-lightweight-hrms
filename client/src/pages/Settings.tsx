import { useEffect, useRef, useState, type FormEvent } from "react";
import { trpc } from "@/_core/trpc";
import AppShell from "@/components/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CURRENCY_LABEL, setCurrency } from "@/lib/format";
import { Building2, ImagePlus, Loader2, Trash2 } from "lucide-react";

export default function Settings() {
  const utils = trpc.useUtils();
  const settings = trpc.settings.get.useQuery();
  const update = trpc.settings.update.useMutation({
    onSuccess: () => {
      utils.settings.get.invalidate();
      utils.me.overview.invalidate();
      utils.dashboard.overview.invalidate();
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    },
  });
  const logoUrl = trpc.settings.logoUploadUrl.useMutation();
  const commitLogo = trpc.settings.commitLogo.useMutation({
    onSuccess: () => {
      utils.settings.get.invalidate();
      utils.me.overview.invalidate();
    },
  });

  const [name, setName] = useState("");
  const [currency, setCurrencyState] = useState("USD");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (settings.data) {
      setName(settings.data.company.name);
      setCurrencyState(settings.data.company.currency);
    }
  }, [settings.data]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    try {
      await update.mutateAsync({ name: name.trim(), currency });
      setCurrency(currency);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings");
    }
  }

  async function onLogoPicked(file: File | null) {
    if (!file) return;
    setLogoError(null);
    if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type)) {
      setLogoError("Please choose a PNG, JPG, WebP or GIF image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setLogoError("Logo must be 2 MB or smaller.");
      return;
    }
    setUploading(true);
    try {
      const { uploadUrl, key } = await logoUrl.mutateAsync({ contentType: file.type as "image/png" | "image/jpeg" | "image/webp" | "image/gif", name: file.name });
      const res = await fetch(uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
      if (!res.ok) throw new Error("Upload failed");
      await commitLogo.mutateAsync({ key, name: file.name });
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : "Could not upload logo");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function removeLogo() {
    setLogoError(null);
    try {
      await update.mutateAsync({ logoKey: null });
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : "Could not remove logo");
    }
  }

  const logoKey = settings.data?.company.logoKey ?? null;

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Company settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your company name, currency and logo. These appear across the workspace and on payslips.
        </p>
      </div>

      {settings.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {settings.error && <p className="text-sm text-destructive">{settings.error.message}</p>}

      {settings.data && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Company details</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={onSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="companyName">Company name</Label>
                  <Input
                    id="companyName"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={120}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="currency">Currency</Label>
                  <select
                    id="currency"
                    value={currency}
                    onChange={(e) => setCurrencyState(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    {settings.data.currencies.map((c) => (
                      <option key={c} value={c}>
                        {CURRENCY_LABEL[c] ?? c}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground">
                    Used for salaries, payroll totals and payslips. Changing it does not convert existing amounts.
                  </p>
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <div className="flex items-center gap-3">
                  <Button type="submit" disabled={update.isPending}>
                    {update.isPending ? "Saving…" : "Save changes"}
                  </Button>
                  {saved && <span className="text-sm text-primary">Saved</span>}
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Company logo</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex h-32 items-center justify-center rounded-lg border border-dashed border-border bg-muted/30">
                {logoKey ? (
                  <img src={`/app-storage/${logoKey}`} alt="Company logo" className="max-h-28 max-w-full rounded-md object-contain" />
                ) : (
                  <div className="flex flex-col items-center text-muted-foreground">
                    <Building2 className="h-8 w-8" />
                    <p className="mt-2 text-xs">No logo yet</p>
                  </div>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => onLogoPicked(e.target.files?.[0] ?? null)}
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                >
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                  {uploading ? "Uploading…" : logoKey ? "Replace logo" : "Upload logo"}
                </Button>
                {logoKey && (
                  <Button type="button" variant="outline" onClick={removeLogo} disabled={update.isPending} aria-label="Remove logo">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">PNG, JPG, WebP or GIF, up to 2 MB.</p>
              {logoError && <p className="text-sm text-destructive">{logoError}</p>}
            </CardContent>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
