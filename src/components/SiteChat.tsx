import { useState, type FormEvent } from "react";
import { useLocation } from "@tanstack/react-router";
import { MessageCircle, Send, X, Bot, Mail } from "lucide-react";
import { SITE_CHAT_QUESTIONS, SUPPORT_EMAIL, siteChatAnswer } from "@/lib/site-chat";

type Msg = { from: "bot" | "you"; text: string; escalate?: boolean; q?: string };

export function SiteChat() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([{ from: "bot", text: "Hi! I'm the OceanHQ assistant. Ask me a general question." }]);
  if (pathname.startsWith("/preview")) return null; // sample sites have their own chat

  function ask(q: string) {
    if (!q.trim()) return;
    const r = siteChatAnswer(q);
    setMsgs((m) => [...m, { from: "you", text: q }, { from: "bot", text: r.text, escalate: r.escalate, q }]);
    setInput("");
  }
  function submit(e: FormEvent) { e.preventDefault(); ask(input); }

  return (
    <div className="fixed bottom-5 right-4 z-50">
      {open && (
        <div className="mb-3 flex h-[26rem] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border bg-card shadow-2xl">
          <div className="flex items-center justify-between bg-primary px-4 py-3 text-primary-foreground">
            <span className="flex items-center gap-2 text-sm font-bold"><Bot className="h-4 w-4" />OceanHQ help</span>
            <button aria-label="Close chat" onClick={() => setOpen(false)}><X className="h-4 w-4" /></button>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3 text-sm">
            {msgs.map((m, i) => (
              <div key={i} className={`max-w-[85%] rounded-2xl px-3 py-2 ${m.from === "you" ? "ml-auto bg-primary text-primary-foreground" : "bg-muted"}`}>
                {m.text}
                {m.escalate && (
                  <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Question from website chat")}&body=${encodeURIComponent(m.q ?? "")}`}
                    className="mt-2 flex items-center gap-1.5 font-semibold text-primary underline"><Mail className="h-3.5 w-3.5" />Email support</a>
                )}
              </div>
            ))}
            {msgs.length === 1 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {SITE_CHAT_QUESTIONS.map((q) => <button key={q} onClick={() => ask(q)} className="rounded-full border px-2.5 py-1 text-xs font-medium hover:bg-muted">{q}</button>)}
              </div>
            )}
          </div>
          <form onSubmit={submit} className="flex gap-2 border-t p-2">
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask a question…" aria-label="Your question" className="h-10 flex-1 rounded-md border bg-background px-3 text-sm" />
            <button aria-label="Send" className="grid h-10 w-10 place-items-center rounded-md bg-primary text-primary-foreground"><Send className="h-4 w-4" /></button>
          </form>
        </div>
      )}
      <button aria-label={open ? "Close help chat" : "Open help chat"} onClick={() => setOpen((o) => !o)}
        className="ml-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xl transition hover:scale-105">
        {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
      </button>
    </div>
  );
}
