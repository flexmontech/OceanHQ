import { describe, expect, it } from "vitest";
import { siteChatAnswer } from "./site-chat";

describe("siteChatAnswer", () => {
  it("answers general enquiries itself", () => {
    expect(siteChatAnswer("How do I join?").escalate).toBe(false);
  });
  it("sends tough questions to support", () => {
    expect(siteChatAnswer("Can I get a refund on my contract?").escalate).toBe(true);
  });
  it("sends unknown questions to support", () => {
    expect(siteChatAnswer("Can you integrate with my ERP?").escalate).toBe(true);
  });
});
