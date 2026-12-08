import { pitches, type Lead } from "@/lib/leads";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_mail/gmail/v1";
const SITE = "https://oceanhq.lovable.app";

const b64 = (s: string) => btoa(Array.from(new TextEncoder().encode(s), (b) => String.fromCharCode(b)).join(""));
const header = (v: string) => (/^[\x00-\x7F]*$/.test(v) ? v : `=?UTF-8?B?${b64(v)}?=`);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function splitPitch(email: string) {
  const m = email.match(/^Subject:\s*(.+)\r?\n+([\s\S]*)$/);
  return m ? { subject: (m[1] ?? "").trim(), body: (m[2] ?? "").trim() } : { subject: "A website for your business", body: email.trim() };
}

function raw(to: string, subject: string, text: string) {
  const boundary = crypto.randomUUID();
  const msg = [`To: ${to}`, `Subject: ${header(subject)}`, "MIME-Version: 1.0", `Content-Type: multipart/alternative; boundary="${boundary}"`, "",
    `--${boundary}`, 'Content-Type: text/plain; charset="UTF-8"', "", text,
    `--${boundary}`, 'Content-Type: text/html; charset="UTF-8"', "", esc(text).replace(/\r?\n/g, "<br>\r\n"), `--${boundary}--`].join("\r\n");
  return b64(msg).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Sends the generated cold email to the lead's own saved address only, then moves it to Pitched. */
export async function sendPitch(leadId: string): Promise<{ ok: boolean; error?: string }> {
  const lov = process.env["LOVABLE_API_KEY"];
  const gm = process.env["GOOGLE_MAIL_API_KEY"];
  if (!lov || !gm) return { ok: false, error: "Gmail is not connected." };
  const { data: lead, error } = await supabaseAdmin.from("leads").select("*").eq("id", leadId).maybeSingle();
  if (error || !lead) return { ok: false, error: "Lead not found." };
  const to = String(lead.email ?? "").trim();
  if (!/^[^\s@\r\n]+@[^\s@\r\n]+\.[^\s@\r\n]+$/.test(to)) return { ok: false, error: "This lead has no valid email address." };
  const { subject, body } = splitPitch(pitches(lead as unknown as Lead, `${SITE}/preview/${lead.slug}`).email);
  const res = await fetch(`${GATEWAY_URL}/users/me/messages/send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${lov}`, "X-Connection-Api-Key": gm, "Content-Type": "application/json" },
    body: JSON.stringify({ raw: raw(to, subject.replace(/[\r\n]/g, " "), body) }),
  });
  if (!res.ok) {
    console.error(`Gmail send failed [${res.status}]: ${await res.text()}`);
    return { ok: false, error: "Gmail couldn't send this email. Please try again." };
  }
  if (lead.stage === "Discovered" || lead.stage === "Active Ready") await supabaseAdmin.from("leads").update({ stage: "Pitched" }).eq("id", leadId);
  return { ok: true };
}
