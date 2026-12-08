import { isHighTrust, prospectScore, slugify } from "@/lib/leads";
import { scanProspects, type Prospect, type ScanInput } from "@/lib/scanner";

export type LiveScanResult = { source: "live" | "sample"; prospects: Prospect[] };

const cache = new Map<string, { at: number; prospects: Prospect[] }>();
const TTL = 1000 * 60 * 60 * 6;

type Raw = { business_name?: string | undefined; owner_name?: string | undefined; phone?: string | undefined; email?: string | undefined; city?: string | undefined; rating?: number | undefined; review_count?: number | undefined; has_website?: boolean | undefined; review?: string | undefined };

type Serp = { title?: string; phone?: string; rating?: number; reviews?: number; website?: string; address?: string };

async function fetchSerp(trade: string, area: string, key: string): Promise<Raw[]> {
  const where = area === "all" ? "Chicago suburbs, IL" : area.startsWith("region:") ? `${area.slice(7)} Chicago suburbs, IL` : `${area}, IL`;
  const url = `https://serpapi.com/search.json?engine=google_maps&type=search&q=${encodeURIComponent(`${trade} ${where}`)}&api_key=${key}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`SerpApi ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = (await res.json()) as { error?: string; local_results?: Serp[] };
  if (json.error) throw new Error(`SerpApi: ${json.error}`);
  return (json.local_results ?? []).map((r) => {
    const m = (r.address ?? "").match(/,\s*([^,]+),\s*IL/);
    return { business_name: r.title, phone: r.phone, rating: r.rating, review_count: r.reviews, has_website: Boolean(r.website), city: m?.[1] };
  });
}

async function fetchGeminiRaw(trade: string, area: string, key: string): Promise<Raw[]> {
  const where = area === "all" ? "the Chicago suburbs (Chicagoland)" : area.startsWith("region:") ? `the ${area.slice(7)} Chicago suburbs` : `${area}, Illinois`;
  const prompt = `Use Google Search to find up to 12 real, currently operating ${trade} businesses in ${where}. Return ONLY a JSON array, no prose. Each item: {"business_name":string,"owner_name":string or "","phone":string or "","email":string or "","city":string,"rating":number (Google rating 0-5),"review_count":number,"has_website":boolean,"review":short customer review quote or ""}. Only include businesses you found in search results; never invent any.`;
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${key}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], tools: [{ google_search: {} }] }),
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) throw new Error("No JSON in Gemini response");
  return JSON.parse(match[0]) as Raw[];
}

function toProspects(rows: Raw[], trade: string, area: string): Prospect[] {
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
  const serp = process.env["serpapi_api_key"];
  const key = process.env["google_api_keys"];
  const filter = (list: Prospect[]) =>
    list
      .filter((p) => p.rating >= input.minRating && p.review_count >= input.minReviews && (!input.onlyNoWebsite || !p.has_website))
      .sort((a, b) => b.score - a.score)
      .slice(0, input.limit ?? 12);
  if (!key && !serp) return { source: "sample", prospects: scanProspects(input) };
  const ck = `${input.trade}|${input.area}`;
  try {
    let hit = cache.get(ck);
    if (!hit || Date.now() - hit.at > TTL) {
      let rows: Raw[] = [];
      if (serp) rows = await fetchSerp(input.trade, input.area, serp).catch((e) => { console.error("SerpApi failed", e); return []; });
      if (!rows.length && key) rows = await fetchGeminiRaw(input.trade, input.area, key);
      hit = { at: Date.now(), prospects: toProspects(rows, input.trade, input.area) };
      if (hit.prospects.length) cache.set(ck, hit);
    }
    if (!hit.prospects.length) return { source: "sample", prospects: scanProspects(input) };
    return { source: "live", prospects: filter(hit.prospects) };
  } catch (e) {
    console.error("liveScan failed", e);
    return { source: "sample", prospects: scanProspects(input) };
  }
}
