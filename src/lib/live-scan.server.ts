import { generateResponse } from "@lovable.dev/ai-gateway";
import { isHighTrust, prospectScore, slugify } from "@/lib/leads";
import { scanProspects, type Prospect, type ScanInput } from "@/lib/scanner";

export type LiveScanResult = { source: "live" | "sample"; prospects: Prospect[] };

const cache = new Map<string, { at: number; prospects: Prospect[] }>();
const TTL = 1000 * 60 * 60 * 6;

type Raw = { business_name?: string; owner_name?: string; phone?: string; email?: string; city?: string; rating?: number; review_count?: number; has_website?: boolean; review?: string };

async function fetchLive(trade: string, area: string): Promise<Prospect[]> {
  const where = area === "all" ? "the Chicago suburbs (Chicagoland)" : area.startsWith("region:") ? `the ${area.slice(7)} Chicago suburbs` : `${area}, Illinois`;
  const prompt = `Search the web (Google Maps, Yelp, BBB listings) to find up to 12 real, currently operating ${trade} businesses in ${where}. Return ONLY a JSON array, no prose. Each item: {"business_name":string,"owner_name":string or "","phone":string or "","email":string or "","city":string,"rating":number (Google rating 0-5),"review_count":number,"has_website":boolean,"review":short customer review quote or ""}. Only include businesses you found in search results; never invent any.`;
  const res = await generateResponse({ model: "openai/gpt-6-astra", tools: [{ type: "web_search" }], input: prompt });
  const text = res.output
    .flatMap((o) => (o.type === "message" ? o.content : []))
    .map((c) => (c.type === "output_text" ? c.text : ""))
    .join("")
    // drop inline citation links like " ([site](url))"
    .replace(/\s*\(\[[^\]]*\]\([^)]*\)\)/g, "");
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) throw new Error("No JSON in Gemini response");
  const rows = JSON.parse(match[0]) as Raw[];
  const seen = new Set<string>();
  const out: Prospect[] = [];
  for (const r of rows) {
    const name = String(r.business_name ?? "").trim();
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const rating = Math.min(5, Math.max(0, Number(r.rating) || 0));
    const review_count = Math.max(0, Math.round(Number(r.review_count) || 0));
    const has_website = Boolean(r.has_website);
    const city = String(r.city || (area.startsWith("region:") || area === "all" ? "Chicago" : area));
    const gaps: string[] = [];
    if (!has_website) gaps.push("No website found");
    if (rating < 4.5) gaps.push("Rating under 4.5");
    if (review_count < 15) gaps.push("Under 15 reviews");
    if (!gaps.length) gaps.push("Reputation matches presence");
    out.push({
      id: `live-${slugify(name)}-${slugify(city)}`,
      business_name: name,
      owner_name: String(r.owner_name ?? ""),
      phone: String(r.phone ?? ""),
      email: String(r.email ?? ""),
      trade,
      city,
      rating,
      review_count,
      has_website,
      reviews: r.review ? [{ author: "Google reviewer", text: String(r.review), rating: Math.round(rating) || 5 }] : [],
      score: prospectScore(rating, review_count, has_website),
      high_trust: isHighTrust(rating, review_count),
      gaps,
    });
  }
  return out;
}

export async function liveScan(input: ScanInput): Promise<LiveScanResult> {
  const filter = (list: Prospect[]) =>
    list
      .filter((p) => p.rating >= input.minRating && p.review_count >= input.minReviews && (!input.onlyNoWebsite || !p.has_website))
      .sort((a, b) => b.score - a.score)
      .slice(0, input.limit ?? 12);
  const ck = `${input.trade}|${input.area}`;
  try {
    let hit = cache.get(ck);
    if (!hit || Date.now() - hit.at > TTL) {
      hit = { at: Date.now(), prospects: await fetchLive(input.trade, input.area) };
      if (hit.prospects.length) cache.set(ck, hit);
    }
    if (!hit.prospects.length) return { source: "sample", prospects: scanProspects(input) };
    return { source: "live", prospects: filter(hit.prospects) };
  } catch (e) {
    console.error("liveScan failed", e);
    return { source: "sample", prospects: scanProspects(input) };
  }
}
