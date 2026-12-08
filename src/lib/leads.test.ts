import { describe, expect, it } from "vitest";
import { isHighTrust, opportunityScore, pitches, STAGES, viewedRecently, wordCount, type Lead } from "./leads";

const lead = {
  business_name: "Fox Valley Comfort HVAC", owner_name: "Mike Kowalski", rating: 4.8,
  review_count: 63, city: "Aurora", trade: "HVAC", slug: "fox",
} as unknown as Lead;

describe("lead rules", () => {
  it("high-trust needs 4.5+ stars and 15+ reviews", () => {
    expect(isHighTrust(4.5, 15)).toBe(true);
    expect(isHighTrust(4.4, 100)).toBe(false);
    expect(isHighTrust(5, 14)).toBe(false);
  });
  it("high-trust leads outscore low-trust ones", () => {
    expect(opportunityScore(4.5, 15)).toBeGreaterThan(opportunityScore(4.4, 14));
  });
  it("viewed just now means within 15 minutes", () => {
    const now = Date.now();
    expect(viewedRecently(new Date(now - 5 * 60_000).toISOString(), now)).toBe(true);
    expect(viewedRecently(new Date(now - 20 * 60_000).toISOString(), now)).toBe(false);
  });
  it("pipeline has five stages and the second is Active Ready", () => {
    expect(STAGES).toEqual(["Discovered", "Active Ready", "Pitched", "Viewed", "Won"]);
    expect(STAGES).not.toContain("Demo Ready");
  });
  it("cold email body stays readable (under 260 words)", () => {
    const body = pitches(lead, "https://x.app/preview/fox").email.split("\n").slice(1).join(" ");
    expect(wordCount(body)).toBeLessThan(260);
  });
});

import { matchesArea, regionOf } from "./leads";
describe("area filter", () => {
  it("groups suburbs into regions", () => {
    expect(regionOf("Schaumburg")).toBe("Northwest");
    expect(regionOf("Joliet")).toBe("Southwest");
    expect(matchesArea("Tinley Park", "region:South")).toBe(true);
    expect(matchesArea("Tinley Park", "region:West")).toBe(false);
    expect(matchesArea("Aurora", "Aurora")).toBe(true);
  });
});

import { auditFor, auditScore } from "./leads";
describe("website audit", () => {
  it("flags a missing email and an unopened demo", () => {
    const c = auditFor({ rating: 4.8, review_count: 63, email: null, phone: "1", owner_name: "Mike", view_count: 0 });
    expect(c.filter((x) => !x.ok).map((x) => x.label)).toEqual(["Email on file", "Opened their demo"]);
    expect(auditScore(c)).toBe(67);
  });
});

import { reviewReply, chatAnswer } from "./leads";
describe("AI demo tools", () => {
  const lead = { business_name: "Acme HVAC", city: "Aurora", owner_name: "Dan Ross", phone: "630-1", trade: "HVAC" };
  it("thanks happy reviewers and signs with owner first name", () => {
    const r = reviewReply({ author: "Jane Doe", text: "Great", rating: 5 }, lead);
    expect(r).toContain("Thank you, Jane");
    expect(r).toContain("Dan, Acme HVAC");
  });
  it("apologizes on low ratings", () => {
    expect(reviewReply({ author: "Bo", text: "Bad", rating: 2 }, lead)).toContain("sorry");
  });
  it("chat confirms free estimates", () => {
    expect(chatAnswer("Do you offer free estimates?", lead)).toContain("free");
  });
});
