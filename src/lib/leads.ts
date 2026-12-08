import type { Tables } from "@/integrations/supabase/types";

export type Lead = Tables<"leads">;
export type Review = { author: string; text: string; rating: number };

export const STAGES = ["Discovered", "Active Ready", "Pitched", "Viewed", "Won"] as const;
export type Stage = (typeof STAGES)[number];

export const TRADES = ["HVAC", "Roofing", "Plumbing", "Tree Service", "Landscaping", "Painting"] as const;
export type Trade = (typeof TRADES)[number];

export const REGIONS = {
  West: ["Aurora", "Naperville", "Wheaton", "West Chicago", "Elmhurst", "Oak Park", "Downers Grove"],
  Northwest: ["Schaumburg", "Arlington Heights", "Elgin", "Palatine", "Des Plaines", "Hoffman Estates"],
  South: ["Tinley Park", "Orland Park", "Oak Lawn", "Harvey", "Homewood", "Chicago Heights"],
  Southwest: ["Joliet", "Bolingbrook", "Plainfield", "Romeoville", "Lockport", "Lemont"],
  East: ["East Chicago", "Hammond", "Whiting", "Calumet City", "Lansing", "Gary"],
} as const;
export type Region = keyof typeof REGIONS;
export const REGION_NAMES = Object.keys(REGIONS) as Region[];

export const CITIES: string[] = Object.values(REGIONS).flat();

export function regionOf(city: string): Region | null {
  for (const r of REGION_NAMES) if ((REGIONS[r] as readonly string[]).includes(city)) return r;
  return null;
}

/** Filter value is "all", "region:<Region>", or a city name. */
export function matchesArea(city: string, filter: string) {
  if (filter === "all") return true;
  if (filter.startsWith("region:")) return regionOf(city) === filter.slice(7);
  return city === filter;
}

export function serviceAreas(city: string): string[] {
  if (NEARBY[city]) return NEARBY[city];
  const r = regionOf(city);
  return r ? [city, ...REGIONS[r].filter((c) => c !== city)] : [city];
}

export function isHighTrust(rating: number, reviews: number) {
  return rating >= 4.5 && reviews >= 15;
}

/** 0–100. Rating drives most of it, review volume adds proof, high-trust gets a bonus. */
export function opportunityScore(rating: number, reviews: number) {
  const ratingPart = Math.max(0, Math.min(1, (rating - 3) / 2)) * 60;
  const reviewPart = Math.min(reviews / 80, 1) * 30;
  const bonus = isHighTrust(rating, reviews) ? 10 : 0;
  return Math.round(ratingPart + reviewPart + bonus);
}

/**
 * Prospect priority: reputation proof plus the size of the gap.
 * A business with no website is the easiest yes, so it gets a boost.
 */
export function prospectScore(rating: number, reviews: number, hasWebsite: boolean) {
  return Math.min(100, opportunityScore(rating, reviews) + (hasWebsite ? 0 : 15));
}

export function viewedRecently(lastViewedAt: string | null, now = Date.now(), windowMin = 15) {
  if (!lastViewedAt) return false;
  return now - new Date(lastViewedAt).getTime() < windowMin * 60_000;
}

export function slugify(s: string) {
  return s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function tradeKey(trade: string) {
  return slugify(trade);
}

type TradeContent = {
  headline: string;
  emergency: string;
  services: { title: string; desc: string }[];
};

export const TRADE_CONTENT = {
  HVAC: {
    headline: "Furnace out? We'll have you warm tonight.",
    emergency: "24/7 emergency heating & cooling repair",
    services: [
      { title: "Furnace Repair", desc: "Same-day diagnosis and repair on all major brands." },
      { title: "AC Installation", desc: "High-efficiency systems sized right for your home." },
      { title: "Seasonal Tune-Ups", desc: "Catch problems before the first cold snap." },
      { title: "Indoor Air Quality", desc: "Humidifiers, filtration, and duct cleaning." },
    ],
  },
  Roofing: {
    headline: "Storm damage? Get your roof inspected free.",
    emergency: "Emergency tarping & leak repair",
    services: [
      { title: "Roof Replacement", desc: "Architectural shingles installed in as little as a day." },
      { title: "Storm & Hail Repair", desc: "We work directly with your insurance adjuster." },
      { title: "Leak Repair", desc: "Fast fixes before water reaches your ceilings." },
      { title: "Gutters & Siding", desc: "Seamless gutters and matching exterior work." },
    ],
  },
  Plumbing: {
    headline: "Burst pipe or no hot water? We pick up.",
    emergency: "24/7 emergency plumbing",
    services: [
      { title: "Leak & Pipe Repair", desc: "Frozen and burst pipes fixed fast." },
      { title: "Water Heaters", desc: "Tank and tankless installs, often same day." },
      { title: "Drain Cleaning", desc: "Camera inspection and hydro-jetting." },
      { title: "Sump Pumps", desc: "Keep your basement dry through spring storms." },
    ],
  },
  "Tree Service": {
    headline: "Dangerous limb over your roof? We'll handle it.",
    emergency: "Emergency storm cleanup",
    services: [
      { title: "Tree Removal", desc: "Safe removal, even in tight spaces." },
      { title: "Trimming & Pruning", desc: "Healthier trees and clear rooflines." },
      { title: "Stump Grinding", desc: "Stumps gone and the area cleaned up." },
      { title: "Storm Cleanup", desc: "Fallen trees cleared fast after storms." },
    ],
  },
  Landscaping: {
    headline: "Get the yard you actually want to sit in.",
    emergency: "Now booking spring & fall cleanups",
    services: [
      { title: "Lawn Care", desc: "Weekly mowing, edging, and fertilization." },
      { title: "Paver Patios", desc: "Patios, walkways, and retaining walls." },
      { title: "Garden Design", desc: "Planting beds built for Illinois seasons." },
      { title: "Seasonal Cleanup", desc: "Leaves, beds, and gutters handled." },
    ],
  },
  Painting: {
    headline: "A fresh coat, done clean and on schedule.",
    emergency: "Booking exterior projects now",
    services: [
      { title: "Interior Painting", desc: "Walls, trim, and ceilings with careful prep." },
      { title: "Exterior Painting", desc: "Weather-tough finishes for Chicagoland winters." },
      { title: "Cabinet Refinishing", desc: "Factory-smooth kitchens without a remodel." },
      { title: "Deck Staining", desc: "Protect and revive wood decks and fences." },
    ],
  },
} satisfies Record<string, TradeContent>;

export function contentFor(trade: string): TradeContent {
  const content: Record<string, TradeContent> = TRADE_CONTENT;
  return content[trade] ?? TRADE_CONTENT.HVAC;
}

export const NEARBY: Record<string, string[]> = {
  Aurora: ["Aurora", "North Aurora", "Montgomery", "Oswego", "Batavia", "Naperville"],
  Joliet: ["Joliet", "Shorewood", "Plainfield", "Lockport", "Crest Hill", "New Lenox"],
  Naperville: ["Naperville", "Aurora", "Lisle", "Warrenville", "Plainfield", "Bolingbrook"],
  Bolingbrook: ["Bolingbrook", "Romeoville", "Woodridge", "Naperville", "Plainfield", "Lemont"],
  Wheaton: ["Wheaton", "Glen Ellyn", "Winfield", "Carol Stream", "West Chicago", "Lombard"],
};

export function firstName(owner: string | null) {
  return owner?.trim().split(/\s+/)[0] || "there";
}

export function pitches(lead: Lead, link: string) {
  const name = firstName(lead.owner_name);
  const trade = lead.trade.toLowerCase();
  const email = `Subject: ${name}, ${lead.rating}★ from ${lead.review_count} reviews deserves more calls

Hi ${name},

I came across ${lead.business_name} while researching the best ${trade} companies in ${lead.city}. A ${lead.rating}★ rating across ${lead.review_count} Google reviews puts you in the top tier locally — your customers clearly trust you.

Here's the problem: when a homeowner has an urgent ${trade} job, they search on their phone, compare two or three options in under a minute, and call whoever looks most established online. Without a strong website, your hard-earned reputation stays hidden, and those calls go to competitors with fewer stars but a better web presence.

So rather than pitch you an idea, I built you a free working demo:
${link}

It already includes:
• Tap-to-call on every screen, so mobile visitors reach you instantly
• Your real reviews front and centre to win trust in seconds
• A free-estimate form that captures leads even after hours
• Your service areas, so you show up for nearby searches

It takes about 30 seconds to look at on your phone. If you like it, we can launch it on your own domain within a week — no long contracts, and you see everything before you decide.

Would you be open to a quick 10-minute call this week to talk it through?

Best regards,
OceanHQ`;

  const sms = `Hi ${name}, saw ${lead.business_name}'s ${lead.rating}★ reviews in ${lead.city}. I made you a free demo website. Want to see it on your phone? ${link}`;

  const call = `OPENER
"Hi, is this ${name}? This is [Your Name] — I work with home service pros around ${lead.city}. Got 30 seconds?"

HOOK
• "You've got ${lead.rating} stars from ${lead.review_count} reviews on Google — that's top tier for ${lead.trade.toLowerCase()} in ${lead.city}."
• "Problem: people find you on Maps, there's no site to check, and they call the next guy."

VALUE
• "I already built you a demo — tap-to-call, your real reviews, a free estimate form."
• "Can I text you the link? It's ${link}"

OBJECTIONS
• "I'm busy / word of mouth is enough" → "Totally — this just catches the calls you're already missing after hours."
• "How much?" → "One flat setup, and it runs on your own domain. Look first, decide after."

CLOSE
"What's the best cell to text it to?"`;

  return { email, sms, call };
}

export function wordCount(s: string) {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

export type AuditCheck = { label: string; ok: boolean; angle: string };

/** Readiness checks built from data we already hold; live site checks arrive with the scanner. */
export function auditFor(lead: Pick<Lead, "rating" | "review_count" | "email" | "phone" | "owner_name" | "view_count">): AuditCheck[] {
  return [
    { label: "Strong rating (4.5+)", ok: lead.rating >= 4.5, angle: "Lead with their reputation — it's their best sales asset." },
    { label: "Review volume (15+)", ok: lead.review_count >= 15, angle: "Offer review-request automation to build proof faster." },
    { label: "Email on file", ok: !!lead.email, angle: "Find a direct email before pitching; phone or SMS first." },
    { label: "Phone on file", ok: !!lead.phone, angle: "Find a phone number for the call script." },
    { label: "Owner name known", ok: !!lead.owner_name, angle: "Look up the owner so the pitch is personal." },
    { label: "Opened their demo", ok: lead.view_count > 0, angle: "Not opened yet — resend the demo link by text." },
  ];
}

export function auditScore(checks: AuditCheck[]) {
  return Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
}

/** Demo-only AI reply to a Google review (scripted until live AI is connected). */
export function reviewReply(review: Review, lead: Pick<Lead, "business_name" | "city" | "owner_name">) {
  const name = review.author.trim().split(/\s+/)[0] || "there";
  const sign = lead.owner_name ? firstName(lead.owner_name) : "The team";
  if (review.rating >= 4)
    return `Thank you, ${name}! We're so glad we could help. Reviews like yours mean a lot to a local ${lead.city} business — we'll be here whenever you need us. — ${sign}, ${lead.business_name}`;
  return `Hi ${name}, thank you for the honest feedback. We're sorry we fell short. Please call us so we can make it right. — ${sign}, ${lead.business_name}`;
}

export const CHAT_QUESTIONS = ["Do you offer free estimates?", "Can you come out today?", "What areas do you serve?"] as const;

/** Demo-only website chat answers (scripted until live AI is connected). */
export function chatAnswer(question: string, lead: Pick<Lead, "business_name" | "city" | "phone" | "trade">) {
  const q = question.toLowerCase();
  if (q.includes("estimate") || q.includes("price") || q.includes("cost"))
    return `Yes! Estimates from ${lead.business_name} are always free. Share your name and number and we'll call you back today.`;
  if (q.includes("today") || q.includes("emergency") || q.includes("now"))
    return `We keep same-day slots for urgent jobs. For the fastest help, call ${lead.phone ?? "us"} — or leave your number here and we'll reach out.`;
  if (q.includes("area") || q.includes("serve") || q.includes("where"))
    return `We serve ${lead.city} and nearby suburbs: ${serviceAreas(lead.city).slice(1, 4).join(", ")}, and more.`;
  return `Great question! A ${lead.trade.toLowerCase()} specialist will follow up shortly. Can I grab your phone number?`;
}
