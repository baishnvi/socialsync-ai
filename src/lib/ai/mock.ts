/**
 * Local demo content model.
 *
 * Used when no AI key is configured, or as a graceful fallback if the
 * configured provider fails. Deterministic templates + variation seeds keep
 * outputs realistic and reproducible, so the live demo always works.
 */

import { hashString, TONE_OPTIONS } from "@/lib/utils";
import { normalizeHashtags } from "@/lib/compliance";

export type MockGenerationInput = {
  businessName: string;
  industry: string;
  description?: string;
  topic: string;
  audience: string;
  tone: string;
  platforms: string[];
  keywords?: string[];
  instructions?: string;
  nonce?: string;
};

export type MockDraft = {
  title: string;
  caption: string;
  hashtags: string[];
  cta: string;
  imagePrompt: string;
  bestTime: string;
};

type Voice = {
  emojis: string[];
  hooks: string[];
  ctas: string[];
  connectors: string[];
};

const VOICES: Record<string, Voice> = {
  professional: {
    emojis: ["📈", "✦", "•"],
    hooks: [
      "A quick thought for every {audience} scrolling past this:",
      "Here's the part of {topic} that actually moves the needle.",
      "We looked closely at {topic}. The details matter more than the noise.",
    ],
    ctas: [
      "Save this for your next planning session.",
      "Explore the full story via the link in bio.",
      "Follow for more practical {industry} insights.",
    ],
    connectors: ["The result:", "What we've learned:", "Here's why it works:"],
  },
  friendly: {
    emojis: ["💛", "🌿", "☀️"],
    hooks: [
      "Small thing. Big difference. That's {topic} for us. 💛",
      "If you're a {audience}, this one's for you.",
      "We kept hearing the same question about {topic}, so let's talk.",
    ],
    ctas: [
      "Send this to someone who'd love it.",
      "Tell us your favourite in the comments — we read every one.",
      "Come say hi at the link in bio.",
    ],
    connectors: ["The best part?", "And honestly?", "Here's the thing:"],
  },
  playful: {
    emojis: ["👀", "☕", "🙌", "✨"],
    hooks: [
      "Okay, {audience} — we need to talk about {topic}. 👀",
      "Plot twist: {topic} doesn't have to be complicated.",
      "Consider this your friendly reminder that {topic} can be fun.",
    ],
    ctas: [
      "Tap the link in bio before you forget. 😉",
      "Drop a ☕ in the comments if you're in.",
      "Send this to your go-to {industry} person.",
    ],
    connectors: ["The fun part?", "Plot twist:", "Real talk:"],
  },
  bold: {
    emojis: ["🔥", "🚀", "⚡"],
    hooks: [
      "Stop settling for average {topic}. You deserve better.",
      "{audience}: this is your sign to raise the bar on {topic}.",
      "Nobody talks about this side of {topic}. Let's change that.",
    ],
    ctas: [
      "Ready? Start at the link in bio. 🚀",
      "Save it. Use it. Thank us later.",
      "Join the people who refuse to settle — link in bio.",
    ],
    connectors: ["No fluff:", "The bottom line:", "Here's the shift:"],
  },
  inspirational: {
    emojis: ["🌱", "✨", "🌤️"],
    hooks: [
      "Every great {topic} story starts with one small decision.",
      "To every {audience} building something quietly: this is for you.",
      "Progress in {topic} rarely looks dramatic. It looks consistent.",
    ],
    ctas: [
      "Save this for the day you need a reminder.",
      "Share it with someone who's building too.",
      "Start small today — link in bio.",
    ],
    connectors: ["Remember:", "Because here's the truth:", "And that's the magic:"],
  },
  luxurious: {
    emojis: ["🥂", "🖤", "✦"],
    hooks: [
      "Quiet luxury, applied to {topic}.",
      "For {audience} who notice the details others skip.",
      "Some things are worth slowing down for. {topic} is one of them.",
    ],
    ctas: [
      "Discover the collection at the link in bio.",
      "Reserve your experience — link in bio.",
      "Explore the details. You'll understand.",
    ],
    connectors: ["The difference:", "Considered in every detail:", "The signature:"],
  },
  casual: {
    emojis: ["👋", "😊", "👍"],
    hooks: [
      "Quick one for the {audience} out there 👋",
      "So, {topic}. We've been thinking about it a lot lately.",
      "No big announcement. Just a little {topic} appreciation.",
    ],
    ctas: [
      "Have a look at the link in bio whenever you get a sec.",
      "Comment your take — curious what you think.",
      "Share it with a friend who'd get it.",
    ],
    connectors: ["Basically:", "Long story short:", "The vibe:"],
  },
  witty: {
    emojis: ["😅", "🎯", "☕"],
    hooks: [
      "Our relationship with {topic} is complicated. Mostly in a good way. 😅",
      "{audience} will understand this. Everyone else, buckle up.",
      "We did the math on {topic}. Then we did it again, because coffee.",
    ],
    ctas: [
      "Tag someone who needs this energy.",
      "Link in bio. No pressure. (Some pressure.)",
      "Save it for later — future you will be grateful.",
    ],
    connectors: ["The verdict:", "Spoiler:", "And yes:"],
  },
  confident: {
    emojis: ["💪", "⚡", "✓"],
    hooks: [
      "We know {topic}. More importantly, we know what {audience} need from it.",
      "Confidence in {topic} isn't loud. It's consistent.",
      "This is what happens when {topic} is done properly.",
    ],
    ctas: [
      "See the difference for yourself — link in bio.",
      "Book a slot and experience it.",
      "Follow for more {industry} done right.",
    ],
    connectors: ["The standard:", "What you get:", "The proof:"],
  },
};

function pick<T>(arr: T[], seed: number): T {
  if (arr.length === 0) {
    throw new Error("pick() requires a non-empty array");
  }
  // hashes are 32-bit unsigned, but `>>` shifts are signed — normalise first
  const index = Math.abs(Math.trunc(seed)) % arr.length;
  return arr[index];
}

function voiceFor(tone: string): Voice {
  const key = tone.toLowerCase().trim();
  if (VOICES[key]) return VOICES[key];
  const match = Object.keys(VOICES).find((k) => key.includes(k));
  if (match) return VOICES[match];
  return VOICES.professional;
}

/** Remove filler words so topic keywords become decent hashtags. */
const STOP_WORDS = new Set([
  "the", "a", "an", "and", "or", "for", "with", "your", "our", "their",
  "this", "that", "from", "into", "about", "how", "why", "what", "when",
  "where", "to", "of", "in", "on", "at", "is", "are", "be", "it", "we",
  "you", "they", "best", "new", "top", "guide", "tips", "ways",
]);

function keywordTags(text: string, limit = 4): string[] {
  const words = text
    .replace(/[^A-Za-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w.toLowerCase()));
  const tags: string[] = [];
  for (let i = 0; i < words.length && tags.length < limit; i += 2) {
    const pair = words.slice(i, i + 2);
    const tag = pair
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join("");
    if (tag.length > 2) tags.push(tag);
  }
  return tags;
}

function sanitizeCaption(caption: string): string {
  return caption
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function generateMockContent(input: MockGenerationInput): MockDraft {
  const nonce = input.nonce ?? "seed";
  const seed = hashString(
    `${nonce}|${input.topic}|${input.tone}|${input.businessName}|${input.audience}`,
  );
  const voice = voiceFor(input.tone || "professional");
  const words = input.topic.trim().split(/\s+/);
  const shortTopic = words.slice(0, 6).join(" ");
  const longTopic = shortTopic.charAt(0).toLowerCase() + shortTopic.slice(1);

  const hook = pick(voice.hooks, seed)
    .replaceAll("{audience}", input.audience.toLowerCase())
    .replaceAll("{topic}", longTopic)
    .replaceAll("{industry}", (input.industry || "our industry").toLowerCase());

  const benefitSeeds = [
    `crafted with the kind of care that shows up in the little details`,
    `built around what ${input.audience.toLowerCase()} actually ask for`,
    `made to fit into real life, not just a perfect photoshoot`,
    `kept simple, honest and genuinely useful`,
    `designed so you can feel the difference from the first moment`,
  ];
  const benefit = benefitSeeds[seed % benefitSeeds.length];

  const proofSeeds = [
    `Every detail is considered — from the first impression to the last.`,
    `No shortcuts, no filler. Just the work we're proud to put our name on.`,
    `It's the small, repeatable choices that turn a good experience into a memorable one.`,
    `We'd rather do one thing properly than ten things halfway.`,
  ];
  const proof = proofSeeds[(seed >> 3) % proofSeeds.length];

  const descriptionLine =
    input.description && input.description.trim().length > 12
      ? `At ${input.businessName}, ${input.description
          .trim()
          .replace(/\.$/, "")
          .replace(/^[A-Z]/, (c) => c.toLowerCase())
          .slice(0, 140)}.`
      : `At ${input.businessName}, this is the kind of ${input.industry.toLowerCase() || "work"} we love putting out into the world.`;

  const connector = pick(voice.connectors, seed >> 2);
  const emoji = pick(voice.emojis, seed >> 4);

  const caption = sanitizeCaption(
    [
      `${hook}`,
      descriptionLine,
      `${connector} ${benefit}. ${proof}`,
      `${input.instructions?.trim() ? `${input.instructions.trim()}\n\n` : ""}${emoji}`,
    ].join("\n\n"),
  );

  const ctas = voice.ctas.map((c) =>
    c
      .replaceAll("{industry}", (input.industry || "social").toLowerCase())
      .replaceAll("{audience}", input.audience.toLowerCase()),
  );

  const brandTag = input.businessName
    .replace(/[^A-Za-z0-9\s]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("")
    .slice(0, 28);

  const industryTag = (input.industry || "Business")
    .replace(/[^A-Za-z0-9\s]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join("");

  const topicTags = keywordTags(input.topic, 4);
  const keywordExtra = (input.keywords ?? []).flatMap((k) => keywordTags(k, 1));

  const genericByTone: Record<string, string[]> = {
    professional: ["BrandStrategy", "BusinessGrowth", "ContentThatWorks"],
    friendly: ["CommunityFirst", "MadeWithLove", "EverydayMoments"],
    playful: ["GoodVibes", "FunFinds", "TellYourFriends"],
    bold: ["NoExcuses", "LevelUp", "MakeItHappen"],
    inspirational: ["DailyInspiration", "KeepGoing", "SmallSteps"],
    luxurious: ["QuietLuxury", "ConsideredDetails", "ElevatedEveryday"],
    casual: ["JustBecause", "EverydayFavourites", "SayHello"],
    witty: ["Relatable", "SendHelp", "InnerMonologue"],
    confident: ["DoItRight", "ProvenProcess", "TheStandard"],
  };
  const toneKey = (Object.keys(genericByTone).find((k) =>
    (input.tone || "").toLowerCase().includes(k),
  ) ?? "professional") as keyof typeof genericByTone;

  const hashtags = normalizeHashtags([
    brandTag,
    industryTag,
    ...topicTags,
    ...keywordExtra,
    ...genericByTone[toneKey],
    "SocialMedia",
    "SmallBusiness",
    "BrandStory",
  ]).slice(0, 12);

  const title = shortTopic.length > 3 ? shortTopic : `${input.businessName} update`;

  return {
    title: title.charAt(0).toUpperCase() + title.slice(1),
    caption: caption.slice(0, 2100),
    hashtags,
    cta: pick(ctas, seed >> 5),
    imagePrompt: `Editorial lifestyle photo about "${shortTopic}" for ${input.businessName}: natural window light, warm tones, shallow depth of field, candid composition, space for text, 4:5 aspect ratio, premium ${input.industry.toLowerCase() || "brand"} aesthetic.`,
    bestTime: pick(
      [
        "Tue–Thu · 11:00 AM – 1:00 PM",
        "Wed & Fri · 6:30 PM – 8:00 PM",
        "Mon–Thu · 12:30 PM – 2:00 PM",
        "Weekends · 10:00 AM – 11:30 AM",
      ],
      seed >> 6,
    ),
  };
}

export const MOCK_TONES = TONE_OPTIONS;
