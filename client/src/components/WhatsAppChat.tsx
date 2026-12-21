import { useEffect, useRef, useState, type FormEvent } from "react";
import { trpc } from "@/_core/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MessageCircle, Send, X, CalendarClock, Check } from "lucide-react";

type Msg = { from: "bot" | "user"; text: string };

const QUICK = [
  "What features do you have?",
  "How much does it cost?",
  "Book a demo meeting",
  "How do I set it up?",
];

const GREETING =
  "Hi! I'm the PeopleDesk assistant. Ask me about features, pricing or setup — or say \"book a meeting\" and I'll set one up for you.";

// Rule-based assistant: answers from a fixed knowledge base about the product.
function answer(input: string): { text: string; openMeeting?: boolean } {
  const q = input.toLowerCase();
  const has = (...words: string[]) => words.some((w) => q.includes(w));

  if (has("meeting", "demo", "call", "talk to", "schedule", "book")) {
    return {
      text: "Happy to set that up. Share a few details and our team will confirm a time with you.",
      openMeeting: true,
    };
  }
  if (has("price", "pricing", "cost", "plan", "how much", "subscription", "pay")) {
    return {
      text: "We have two monthly plans, billed per company:\n• Starter — $29/month: up to 10 employees, employee records, on-demand payroll, monthly/weekly pay, HR admin + employee roles.\n• Growth — $59/month: everything in Starter plus priority support, custom pay frequencies, subscription history and unlimited payroll runs.\nEvery workspace starts with a 30-day trial. You can switch plans anytime from the Subscription page.",
    };
  }
  if (has("feature", "what can", "do you", "include", "payroll", "employee", "leave", "payslip", "role", "what is")) {
    return {
      text: "PeopleDesk is a lightweight HRMS for teams under 10. You get:\n• Employee records — designation, salary, holiday pay, pay frequency, bank and tax details\n• On-demand payroll — monthly, bi-weekly or weekly, draft then finalize\n• Payslip PDF downloads for employees\n• Leave requests with HR approval\n• Roles — HR admin manages everything; employees see only their own profile and payslips\n• Company settings — name, currency and logo\n• Monthly subscription with Razorpay payments",
    };
  }
  if (has("setup", "start", "sign up", "signup", "trial", "how do i", "get started", "onboard")) {
    return {
      text: "Getting started takes about two minutes:\n1. Click \"Start free trial\" and create your workspace with your work email.\n2. Add your employees under Employees.\n3. Go to Payroll and generate your first run.\n4. Invite your team under Team and set their roles.\nYou're on a 30-day trial from the moment you sign up — no card needed to start.",
    };
  }
  if (has("razorpay", "payment", "card", "billing", "invoice")) {
    return {
      text: "Subscription payments are handled securely through Razorpay. From the Subscription page, pick a plan and complete checkout — your plan activates as soon as the payment is verified.",
    };
  }
  if (has("hello", "hi", "hey", "help")) {
    return { text: GREETING };
  }
  return {
    text: "I can help with features, pricing, setup, or booking a meeting. Try one of the suggestions below, or tell me what you'd like to know.",
  };
}

export default function WhatsAppChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([{ from: "bot", text: GREETING }]);
  const [draft, setDraft] = useState("");
  const [meetingOpen, setMeetingOpen] = useState(false);
  const [meetingDone, setMeetingDone] = useState(false);
  const [meetingError, setMeetingError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", email: "", company: "", preferredTime: "", message: "" });
  const scrollRef = useRef<HTMLDivElement>(null);
  const createLead = trpc.leads.create.useMutation();

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, meetingOpen, open]);

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    const reply = answer(trimmed);
    setMessages((m) => [...m, { from: "user", text: trimmed }, { from: "bot", text: reply.text }]);
    setDraft("");
    if (reply.openMeeting) {
      setMeetingDone(false);
      setMeetingError(null);
      setMeetingOpen(true);
    }
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMeetingError(null);
    createLead
      .mutateAsync({
        name: form.name.trim(),
        email: form.email.trim(),
        company: form.company.trim() || null,
        topic: "demo",
        message: form.message.trim() || null,
        preferredTime: form.preferredTime.trim() || null,
      })
      .then(() => {
        setMeetingOpen(false);
        setMeetingDone(true);
        setMessages((m) => [
          ...m,
          {
            from: "bot",
            text: `Thanks ${form.name.trim().split(" ")[0]} — your meeting request is saved. Our team will follow up at ${form.email.trim()} to confirm a time.`,
          },
        ]);
        setForm({ name: "", email: "", company: "", preferredTime: "", message: "" });
      })
      .catch((err: unknown) => {
        setMeetingError(err instanceof Error ? err.message : "Could not send the request. Please try again.");
      });
  }

  return (
    <>
      {/* Floating WhatsApp-style button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close chat" : "Chat with us on WhatsApp"}
        className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg shadow-black/20 transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-7 w-7" />}
        {!open && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
            1
          </span>
        )}
      </button>

      {open && (
        <div className="fixed bottom-24 right-5 z-50 flex max-h-[min(620px,calc(100vh-7rem))] w-[min(380px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
          {/* Header */}
          <div className="flex items-center gap-3 bg-[#075E54] px-4 py-3 text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#25D366] text-white">
              <MessageCircle className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">PeopleDesk Assistant</p>
              <p className="text-[11px] text-white/75">AI chat · replies instantly</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md p-1 hover:bg-white/10"
              aria-label="Close chat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 space-y-2.5 overflow-y-auto bg-[#ECE5DD] px-3 py-4">
            {messages.map((m, i) => (
              <div key={i} className={m.from === "user" ? "flex justify-end" : "flex justify-start"}>
                <div
                  className={
                    m.from === "user"
                      ? "max-w-[85%] whitespace-pre-line rounded-xl rounded-br-sm bg-[#DCF8C6] px-3 py-2 text-sm text-foreground shadow-sm"
                      : "max-w-[85%] whitespace-pre-line rounded-xl rounded-bl-sm bg-white px-3 py-2 text-sm text-foreground shadow-sm"
                  }
                >
                  {m.text}
                </div>
              </div>
            ))}

            {meetingOpen && (
              <form onSubmit={onSubmit} className="space-y-2.5 rounded-xl bg-white p-3 shadow-sm">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <CalendarClock className="h-3.5 w-3.5 text-primary" /> Book a meeting
                </p>
                <div className="space-y-1">
                  <Label htmlFor="wa-name" className="text-xs">Name</Label>
                  <Input
                    id="wa-name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    maxLength={120}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="wa-email" className="text-xs">Work email</Label>
                  <Input
                    id="wa-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    required
                    maxLength={200}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="wa-company" className="text-xs">Company (optional)</Label>
                  <Input
                    id="wa-company"
                    value={form.company}
                    onChange={(e) => setForm({ ...form, company: e.target.value })}
                    maxLength={120}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="wa-time" className="text-xs">Preferred time (optional)</Label>
                  <Input
                    id="wa-time"
                    value={form.preferredTime}
                    onChange={(e) => setForm({ ...form, preferredTime: e.target.value })}
                    placeholder="e.g. Tue afternoon, IST"
                    maxLength={200}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="wa-msg" className="text-xs">What would you like to discuss? (optional)</Label>
                  <textarea
                    id="wa-msg"
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    rows={2}
                    maxLength={2000}
                    className="flex w-full rounded-md border border-input bg-transparent px-2.5 py-1.5 text-sm shadow-sm"
                  />
                </div>
                {meetingError && <p className="text-xs text-destructive">{meetingError}</p>}
                <div className="flex justify-end gap-2 pt-1">
                  <Button type="button" size="sm" variant="outline" onClick={() => setMeetingOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={createLead.isPending}>
                    {createLead.isPending ? "Sending…" : "Request meeting"}
                  </Button>
                </div>
              </form>
            )}

            {meetingDone && !meetingOpen && (
              <div className="flex items-center gap-1.5 rounded-lg bg-white/70 px-3 py-1.5 text-[11px] text-muted-foreground">
                <Check className="h-3 w-3 text-primary" /> Meeting request saved
              </div>
            )}
          </div>

          {/* Quick replies */}
          <div className="flex flex-wrap gap-1.5 border-t border-border bg-card px-3 py-2">
            {QUICK.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => send(q)}
                className="rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(draft);
            }}
            className="flex items-center gap-2 border-t border-border bg-card px-3 py-2.5"
          >
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Type a message…"
              aria-label="Message"
              maxLength={500}
              className="h-9 flex-1 rounded-full bg-background text-sm"
            />
            <Button type="submit" size="icon" className="h-9 w-9 shrink-0 rounded-full" aria-label="Send message">
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      )}
    </>
  );
}
