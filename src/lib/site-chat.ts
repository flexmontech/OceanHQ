export const SUPPORT_EMAIL = "info@flexmon.tech";

export const SITE_CHAT_QUESTIONS = [
  "What is OceanHQ?",
  "How does it work?",
  "How much does it cost?",
  "How do I join?",
];

const FAQ: { keys: string[]; answer: string }[] = [
  { keys: ["what is", "oceanhq", "about", "who are"], answer: "OceanHQ helps local businesses get found online. We spot businesses with little or no web presence, build them a sample website, and help them win more calls." },
  { keys: ["how does", "work", "process", "steps"], answer: "Simple: we find local businesses, check how ready they are online, build a sample website, share it, and help them launch it on their own domain." },
  { keys: ["sample", "demo", "preview", "website"], answer: "Each sample website is built around the business's real name, reviews and service area, so owners can see exactly how their new site would look." },
  { keys: ["ai", "chatbot", "review repl", "assistant"], answer: "We offer AI tools for clients: a 24/7 website chat assistant and ready-made replies to Google reviews." },
  { keys: ["join", "sign up", "signup", "pilot", "start"], answer: "You can join the pilot from the Join page at the top of the site. We'll be in touch shortly after." },
  { keys: ["area", "where", "chicago", "suburb", "location"], answer: "We currently serve Chicago and the surrounding suburbs — west, northwest, south, southwest and east." },
  { keys: ["contact", "email", "phone", "address", "reach"], answer: `You can reach us at info@oceanhq.tech, or visit 546 Main Street, Chicago, IL.` },
  { keys: ["hello", "hi", "hey"], answer: "Hello! Ask me anything general about OceanHQ." },
];

export type ChatReply = { text: string; escalate: boolean };

/** Scripted answers for general enquiries; anything unmatched or account-specific goes to support. */
export function siteChatAnswer(question: string): ChatReply {
  const q = question.toLowerCase();
  const tough = ["price", "cost", "pricing", "refund", "contract", "legal", "invoice", "billing", "complaint", "bug", "broken", "account"];
  if (tough.some((k) => q.includes(k))) {
    return { text: "That's a great question for our support team — they'll give you an exact answer.", escalate: true };
  }
  const hit = FAQ.find((f) => f.keys.some((k) => new RegExp(`\\b${k}`).test(q)));
  if (hit) return { text: hit.answer, escalate: false };
  return { text: "I'm not sure about that one. Our support team can help you directly.", escalate: true };
}
