/**
 * Idempotent demo seed.
 *
 * Creates a ready-to-explore workspace (Brew & Bloom Coffee Roasters) with a
 * realistic post history across every lifecycle state: drafts, pending
 * approvals, scheduled posts, published posts, a partial failure, a hard
 * failure, retry logs and a rejected post with compliance violations.
 *
 * Demo login: demo@socialpilot.ai / demo1234
 */

import "dotenv/config";
import {
  PrismaClient,
  type ApprovalAction,
  type JobStatus,
  type Platform,
  type PostStatus,
  type Prisma,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import { validateContent } from "../src/lib/compliance";

const prisma = new PrismaClient();

const DEMO_EMAIL = "demo@socialpilot.ai";
const REVIEWER_EMAIL = "priya@socialpilot.ai";
const DEMO_PASSWORD = "demo1234";
const DEMO_SLUG = "brew-and-bloom";

const OWNER_NAME = "Aarav Mehta";
const REVIEWER_NAME = "Priya Nair";

function at(daysAgo: number, hour = 10, minute = 0) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, minute, 0, 0);
  return date;
}

function inFuture(hours: number, hour?: number) {
  const date = new Date(Date.now() + hours * 60 * 60 * 1000);
  if (hour !== undefined) date.setHours(hour, 0, 0, 0);
  return date;
}

function minutesAfter(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

type SeedLog = {
  level: string;
  message: string;
  attempt: number;
  at: Date;
};

type SeedJob = {
  platform: Platform;
  status: JobStatus;
  attempts: number;
  providerRef?: string;
  lastError?: string;
  lastErrorCode?: string;
  logs: SeedLog[];
  simulateFailure?: boolean;
};

type SeedEvent = {
  action: ApprovalAction;
  actorName: string;
  note?: string;
  at: Date;
  metadata?: Record<string, unknown>;
};

type SeedPost = {
  title: string;
  topic: string;
  audience: string;
  tone: string;
  platforms: Platform[];
  caption: string;
  hashtags: string[];
  cta: string;
  imagePrompt: string;
  status: PostStatus;
  createdAt: Date;
  updatedAt?: Date;
  approvedAt?: Date;
  publishedAt?: Date;
  scheduledFor?: Date;
  rejectedReason?: string;
  lastError?: string;
  edited?: boolean;
  jobs: SeedJob[];
  events: SeedEvent[];
};

const AUDIENCE = "Urban coffee lovers aged 22–40";
const HASHTAG_BASE = ["#BrewAndBloom", "#SpecialtyCoffee", "#SlowCoffee"];

const IMAGE_PROMPT = (topic: string) =>
  `Editorial lifestyle photograph about "${topic}" for a specialty coffee roastery: warm morning light through a cafe window, ceramic cup with visible crema, shallow depth of field, muted earthy palette, candid composition, 4:5.`;

async function resetDemo() {
  const existing = await prisma.user.findUnique({
    where: { email: DEMO_EMAIL },
  });
  if (existing) {
    await prisma.workspace.delete({ where: { id: existing.workspaceId } });
    console.log("↺ Removed existing demo workspace.");
  }
}

function buildPosts(): SeedPost[] {
  const posts: SeedPost[] = [];

  // 1 ─ Published on both platforms, with one retry on Instagram
  {
    const created = at(7, 9, 15);
    const submitted = minutesAfter(created, 20);
    const approved = minutesAfter(created, 95);
    const published = at(6, 11, 4);
    const caption = `The monsoon coffees are here. ☔

This year's Chikmagalur lot is floral up front, with a slow honeyed finish that lingers longer than the rain. We roast it in small batches every Tuesday — never more than we can taste.

Our head roaster, Meera, spent three weeks dialling in this profile. It's the most balanced cup we've put our name on all year.

Tap the link in bio to meet the lot before it sells out.`;
    posts.push({
      title: "Monsoon single-origin drop",
      topic: "The monsoon single-origin release from Chikmagalur",
      audience: AUDIENCE,
      tone: "Friendly",
      platforms: ["INSTAGRAM", "FACEBOOK"],
      caption,
      hashtags: [
        ...HASHTAG_BASE,
        "#ChikmagalurCoffee",
        "#SingleOrigin",
        "#ThirdWaveCoffee",
        "#CoffeeLovers",
        "#BengaluruCafe",
      ],
      cta: "Tap the link in bio to meet the lot before it sells out.",
      imagePrompt: IMAGE_PROMPT("monsoon single-origin coffee"),
      status: "PUBLISHED",
      createdAt: created,
      updatedAt: published,
      approvedAt: approved,
      publishedAt: published,
      events: [
        { action: "SUBMITTED", actorName: OWNER_NAME, note: "Ready for review.", at: submitted },
        { action: "APPROVED", actorName: REVIEWER_NAME, note: "Lovely origin story — approved.", at: approved },
        { action: "PUBLISHING_STARTED", actorName: "System", note: "Publishing to instagram started.", at: published },
        { action: "PUBLISHED", actorName: "System", note: "All platform jobs completed successfully.", at: minutesAfter(published, 1) },
      ],
      jobs: [
        {
          platform: "INSTAGRAM",
          status: "PUBLISHED",
          attempts: 2,
          providerRef: "mock_instagram_m1x9k2",
          logs: [
            { level: "info", message: "Attempt 1/4 started on INSTAGRAM", attempt: 1, at: published },
            { level: "error", message: "Meta rate limit reached while creating the post (429). Retrying in 15s (attempt 2/4).", attempt: 1, at: minutesAfter(published, 0.2) },
            { level: "info", message: "Attempt 2/4 started on INSTAGRAM", attempt: 2, at: minutesAfter(published, 0.4) },
            { level: "success", message: "Published successfully · mock_instagram_m1x9k2", attempt: 2, at: minutesAfter(published, 1) },
          ],
        },
        {
          platform: "FACEBOOK",
          status: "PUBLISHED",
          attempts: 1,
          providerRef: "mock_facebook_f2a8l1",
          logs: [
            { level: "info", message: "Attempt 1/4 started on FACEBOOK", attempt: 1, at: published },
            { level: "success", message: "Published successfully · mock_facebook_f2a8l1", attempt: 1, at: minutesAfter(published, 0.8) },
          ],
        },
      ],
    });
  }

  // 2 ─ Published on Instagram
  {
    const created = at(4, 8, 30);
    const submitted = minutesAfter(created, 15);
    const approved = minutesAfter(created, 70);
    const published = at(3, 9, 30);
    const caption = `Cold brew is a patience game. ⏳

We steep ours for 18 hours — long enough to pull out the cocoa and stone-fruit notes, short enough to keep the finish clean. No heat. No shortcuts.

Bottles drop every Friday at 8am. They usually disappear by noon, so set a reminder if you've been meaning to try one.

Save this post for your Friday reminder. 🧊`;
    posts.push({
      title: "The 18-hour cold brew ritual",
      topic: "The 18-hour cold brew ritual",
      audience: AUDIENCE,
      tone: "Playful",
      platforms: ["INSTAGRAM"],
      caption,
      hashtags: [...HASHTAG_BASE, "#ColdBrew", "#CoffeeRitual", "#BengaluruCoffee", "#CoffeeTime"],
      cta: "Save this post for your Friday reminder.",
      imagePrompt: IMAGE_PROMPT("cold brew coffee bottles"),
      status: "PUBLISHED",
      createdAt: created,
      updatedAt: published,
      approvedAt: approved,
      publishedAt: published,
      events: [
        { action: "SUBMITTED", actorName: OWNER_NAME, at: submitted },
        { action: "APPROVED", actorName: REVIEWER_NAME, note: "Approved — great hook.", at: approved },
        { action: "PUBLISHING_STARTED", actorName: "System", at: published },
        { action: "PUBLISHED", actorName: "System", at: minutesAfter(published, 1) },
      ],
      jobs: [
        {
          platform: "INSTAGRAM",
          status: "PUBLISHED",
          attempts: 1,
          providerRef: "mock_instagram_c4b7q9",
          logs: [
            { level: "info", message: "Attempt 1/4 started on INSTAGRAM", attempt: 1, at: published },
            { level: "success", message: "Published successfully · mock_instagram_c4b7q9", attempt: 1, at: minutesAfter(published, 1) },
          ],
        },
      ],
    });
  }

  // 3 ─ Published on both platforms, high quality score
  {
    const created = at(2, 7, 45);
    const submitted = minutesAfter(created, 25);
    const approved = minutesAfter(created, 110);
    const published = at(1, 12, 0);
    const caption = `Great coffee starts long before the roastery. 🌱

This month we're celebrating the families behind our beans in Chikmagalur — third-generation growers who hand-pick each cherry and dry it slowly on raised beds.

We pay above the commodity rate, every season, because good coffee shouldn't come at someone else's expense.

Read their story at the link in bio.`;
    posts.push({
      title: "Meet the farmers behind your cup",
      topic: "The farming families behind our single-origin beans",
      audience: AUDIENCE,
      tone: "Inspirational",
      platforms: ["FACEBOOK", "INSTAGRAM"],
      caption,
      hashtags: [
        ...HASHTAG_BASE,
        "#DirectTrade",
        "#FarmToCup",
        "#Chikmagalur",
        "#SustainableCoffee",
        "#KnowYourFarmer",
      ],
      cta: "Read their story at the link in bio.",
      imagePrompt: IMAGE_PROMPT("coffee farmer holding harvested cherries"),
      status: "PUBLISHED",
      createdAt: created,
      updatedAt: published,
      approvedAt: approved,
      publishedAt: published,
      edited: true,
      events: [
        { action: "SUBMITTED", actorName: OWNER_NAME, at: submitted },
        { action: "APPROVED", actorName: REVIEWER_NAME, note: "Beautiful. Approved for both platforms.", at: approved },
        { action: "PUBLISHING_STARTED", actorName: "System", at: published },
        { action: "PUBLISHED", actorName: "System", at: minutesAfter(published, 2) },
      ],
      jobs: [
        {
          platform: "FACEBOOK",
          status: "PUBLISHED",
          attempts: 1,
          providerRef: "mock_facebook_h8k2p4",
          logs: [
            { level: "info", message: "Attempt 1/4 started on FACEBOOK", attempt: 1, at: published },
            { level: "success", message: "Published successfully · mock_facebook_h8k2p4", attempt: 1, at: minutesAfter(published, 1) },
          ],
        },
        {
          platform: "INSTAGRAM",
          status: "PUBLISHED",
          attempts: 1,
          providerRef: "mock_instagram_h8k2p5",
          logs: [
            { level: "info", message: "Attempt 1/4 started on INSTAGRAM", attempt: 1, at: minutesAfter(published, 0.1) },
            { level: "success", message: "Published successfully · mock_instagram_h8k2p5", attempt: 1, at: minutesAfter(published, 1.2) },
          ],
        },
      ],
    });
  }

  // 4 ─ Scheduled for tomorrow
  {
    const created = at(1, 14, 10);
    const submitted = minutesAfter(created, 30);
    const approved = minutesAfter(created, 120);
    const scheduledFor = inFuture(26, 11);
    const caption = `Ever wondered what “notes of jasmine” actually tastes like? ☕

Join our Saturday cupping table — six coffees, one guided tasting, zero jargon. We'll walk you through aroma, acidity and body, and you'll leave knowing exactly what you love.

Saturday · 11am · 12 seats only.`;
    posts.push({
      title: "Saturday cupping table",
      topic: "A guided coffee cupping session at the roastery",
      audience: AUDIENCE,
      tone: "Friendly",
      platforms: ["INSTAGRAM", "FACEBOOK"],
      caption,
      hashtags: [...HASHTAG_BASE, "#CuppingSession", "#BengaluruEvents", "#CoffeeTasting", "#WeekendPlans"],
      cta: "Book your seat via the link in bio.",
      imagePrompt: IMAGE_PROMPT("coffee cupping table with tasting cups"),
      status: "SCHEDULED",
      createdAt: created,
      updatedAt: approved,
      approvedAt: approved,
      scheduledFor,
      events: [
        { action: "SUBMITTED", actorName: OWNER_NAME, at: submitted },
        { action: "APPROVED", actorName: REVIEWER_NAME, note: "Approved — the details are clear.", at: approved },
        { action: "SCHEDULED", actorName: REVIEWER_NAME, note: `Scheduled for ${scheduledFor.toISOString()}.`, at: approved, metadata: { scheduledFor: scheduledFor.toISOString() } },
      ],
      jobs: [
        {
          platform: "INSTAGRAM",
          status: "SCHEDULED",
          attempts: 0,
          logs: [{ level: "info", message: "Job scheduled and waiting for its publish window.", attempt: 0, at: approved }],
        },
        {
          platform: "FACEBOOK",
          status: "SCHEDULED",
          attempts: 0,
          logs: [{ level: "info", message: "Job scheduled and waiting for its publish window.", attempt: 0, at: approved }],
        },
      ],
    });
  }

  // 5 ─ Scheduled in three days
  {
    const created = at(0, 9, 0);
    const approved = new Date(Date.now() - 5 * 60 * 60 * 1000);
    const scheduledFor = inFuture(72, 10);
    const caption = `The Diwali blend is back — and this year it's personal. ✨

We built it around cardamom, jaggery and a warm, syrupy body — the flavours of home, in a cup you can share. Each box comes with a hand-written brewing card.

Pre-orders close Sunday.`;
    posts.push({
      title: "Diwali blend pre-orders",
      topic: "Limited Diwali blend pre-order launch",
      audience: AUDIENCE,
      tone: "Luxurious",
      platforms: ["INSTAGRAM"],
      caption,
      hashtags: [...HASHTAG_BASE, "#DiwaliBlend", "#FestiveCoffee", "#GiftingIdeas", "#IndianCoffee"],
      cta: "Tap the link in bio to reserve yours.",
      imagePrompt: IMAGE_PROMPT("festive Diwali coffee gift box with diyas"),
      status: "SCHEDULED",
      createdAt: created,
      updatedAt: approved,
      approvedAt: approved,
      scheduledFor,
      events: [
        { action: "SUBMITTED", actorName: OWNER_NAME, at: minutesAfter(created, 25) },
        { action: "APPROVED", actorName: REVIEWER_NAME, at: approved, note: "Lovely festive angle." },
        { action: "SCHEDULED", actorName: REVIEWER_NAME, note: `Scheduled for ${scheduledFor.toISOString()}.`, at: approved, metadata: { scheduledFor: scheduledFor.toISOString() } },
      ],
      jobs: [
        {
          platform: "INSTAGRAM",
          status: "SCHEDULED",
          attempts: 0,
          logs: [{ level: "info", message: "Job scheduled and waiting for its publish window.", attempt: 0, at: approved }],
        },
      ],
    });
  }

  // 6 ─ Pending approval (edited once, reviewer must look again)
  {
    const created = at(0, 8, 20);
    const submitted = new Date(Date.now() - 3 * 60 * 60 * 1000);
    const caption = `Our roastery runs on sunshine. ☀️

Last year we installed 24 solar panels on the roof. This month they covered 71% of our energy use — including every roast we've shipped.

It's a small step for coffee, and a meaningful one for the neighbourhood. We're sharing the full numbers on the blog, including what didn't work in the first six months.

Tell us what sustainability project you'd like to see us tackle next.`;
    posts.push({
      title: "Our roastery runs on sunshine",
      topic: "How solar panels power the roastery",
      audience: AUDIENCE,
      tone: "Professional",
      platforms: ["INSTAGRAM", "FACEBOOK"],
      caption,
      hashtags: [...HASHTAG_BASE, "#SolarEnergy", "#CleanEnergy", "#SustainableCoffee", "#GreenBusiness"],
      cta: "Tell us what we should tackle next in the comments.",
      imagePrompt: IMAGE_PROMPT("solar panels on a roastery roof at golden hour"),
      status: "PENDING_APPROVAL",
      createdAt: created,
      updatedAt: submitted,
      edited: true,
      events: [
        { action: "SUBMITTED", actorName: OWNER_NAME, at: submitted, note: "Added the exact energy numbers." },
      ],
      jobs: [],
    });
  }

  // 7 ─ Draft
  {
    const created = at(1, 16, 40);
    const caption = `Behind the bar with Meera — 5am, before the first order. 🌙

The grinder is the first sound of the day. Then the kettle. Then the quiet fifteen minutes where the whole roastery smells like the week ahead.

We're putting together a short film about the people who make your morning coffee happen.`;
    posts.push({
      title: "Behind the bar with Meera",
      topic: "A day in the life of our head barista",
      audience: AUDIENCE,
      tone: "Casual",
      platforms: ["INSTAGRAM"],
      caption,
      hashtags: [...HASHTAG_BASE, "#BehindTheBar", "#BaristaLife", "#BengaluruCafe"],
      cta: "Follow along for the full film.",
      imagePrompt: IMAGE_PROMPT("barista preparing coffee at dawn"),
      status: "DRAFT",
      createdAt: created,
      updatedAt: created,
      events: [],
      jobs: [],
    });
  }

  // 8 ─ Partially published (Instagram ok, Facebook failed after retries)
  {
    const created = at(3, 10, 0);
    const submitted = minutesAfter(created, 20);
    const approved = minutesAfter(created, 80);
    const publishedAt = at(2, 12, 10);
    const failedAt = minutesAfter(publishedAt, 9);
    const caption = `Latte art shouldn't be intimidating. 🥛

We're hosting a hands-on pour workshop — milk texture, pitcher position, and the two shapes that make every cup look intentional. Small groups, real practice, and as many attempts as you need.

No experience required. Just bring your curiosity (and maybe an apron).`;
    posts.push({
      title: "Latte art workshop announcement",
      topic: "Hands-on latte art workshop",
      audience: AUDIENCE,
      tone: "Playful",
      platforms: ["INSTAGRAM", "FACEBOOK"],
      caption,
      hashtags: [...HASHTAG_BASE, "#LatteArt", "#CoffeeWorkshop", "#BengaluruWorkshops", "#BaristaSkills"],
      cta: "Reserve your spot at the link in bio.",
      imagePrompt: IMAGE_PROMPT("latte art being poured into a ceramic cup"),
      status: "PARTIALLY_PUBLISHED",
      createdAt: created,
      updatedAt: failedAt,
      approvedAt: approved,
      publishedAt,
      lastError: "Temporary provider outage — media service unavailable (503).",
      events: [
        { action: "SUBMITTED", actorName: OWNER_NAME, at: submitted },
        { action: "APPROVED", actorName: REVIEWER_NAME, at: approved },
        { action: "PUBLISHING_STARTED", actorName: "System", at: publishedAt },
        { action: "PUBLISHED", actorName: "System", note: "Instagram published. Facebook job needs attention.", at: minutesAfter(publishedAt, 1) },
      ],
      jobs: [
        {
          platform: "INSTAGRAM",
          status: "PUBLISHED",
          attempts: 1,
          providerRef: "mock_instagram_w3n8r2",
          logs: [
            { level: "info", message: "Attempt 1/4 started on INSTAGRAM", attempt: 1, at: publishedAt },
            { level: "success", message: "Published successfully · mock_instagram_w3n8r2", attempt: 1, at: minutesAfter(publishedAt, 1) },
          ],
        },
        {
          platform: "FACEBOOK",
          status: "FAILED",
          attempts: 4,
          lastError: "Temporary provider outage — media service unavailable (503).",
          lastErrorCode: "PROVIDER_UNAVAILABLE",
          logs: [
            { level: "info", message: "Attempt 1/4 started on FACEBOOK", attempt: 1, at: publishedAt },
            { level: "error", message: "Temporary provider outage — media service unavailable (503). Retrying in 5s (attempt 2/4).", attempt: 1, at: minutesAfter(publishedAt, 0.1) },
            { level: "info", message: "Attempt 2/4 started on FACEBOOK", attempt: 2, at: minutesAfter(publishedAt, 0.2) },
            { level: "error", message: "Temporary provider outage — media service unavailable (503). Retrying in 15s (attempt 3/4).", attempt: 2, at: minutesAfter(publishedAt, 0.4) },
            { level: "info", message: "Attempt 3/4 started on FACEBOOK", attempt: 3, at: minutesAfter(publishedAt, 0.7) },
            { level: "error", message: "Temporary provider outage — media service unavailable (503). Retrying in 45s (attempt 4/4).", attempt: 3, at: minutesAfter(publishedAt, 1) },
            { level: "info", message: "Attempt 4/4 started on FACEBOOK", attempt: 4, at: minutesAfter(publishedAt, 2) },
            { level: "error", message: "Publishing failed after 4 attempts: Temporary provider outage — media service unavailable (503).", attempt: 4, at: failedAt },
          ],
        },
      ],
    });
  }

  // 9 ─ Failed on both platforms
  {
    const created = at(1, 11, 30);
    const submitted = minutesAfter(created, 30);
    const approved = minutesAfter(created, 95);
    const startedAt = new Date(Date.now() - 5 * 60 * 60 * 1000);
    const failedAt = new Date(Date.now() - 4.5 * 60 * 60 * 1000);
    const caption = `The holiday gifting guide is here. 🎁

Three boxes, three moods: the slow-morning drinker, the experimental brewer, and the friend who says “just a good filter coffee” and means it.

Every box ships with whole beans roasted the week it leaves us.`;
    posts.push({
      title: "Holiday gifting guide",
      topic: "Holiday coffee gifting guide",
      audience: AUDIENCE,
      tone: "Warm",
      platforms: ["FACEBOOK", "INSTAGRAM"],
      caption,
      hashtags: [...HASHTAG_BASE, "#HolidayGifting", "#CoffeeGift", "#GiftGuide", "#ChristmasGifting"],
      cta: "Shop the guide at the link in bio.",
      imagePrompt: IMAGE_PROMPT("coffee gift boxes styled for the holidays"),
      status: "FAILED",
      createdAt: created,
      updatedAt: failedAt,
      approvedAt: approved,
      lastError: "Upstream media container timed out (504).",
      events: [
        { action: "SUBMITTED", actorName: OWNER_NAME, at: submitted },
        { action: "APPROVED", actorName: REVIEWER_NAME, at: approved },
        { action: "PUBLISHING_STARTED", actorName: "System", at: startedAt },
      ],
      jobs: [
        {
          platform: "FACEBOOK",
          status: "FAILED",
          attempts: 4,
          lastError: "Upstream media container timed out (504).",
          lastErrorCode: "PROVIDER_TIMEOUT",
          logs: [
            { level: "info", message: "Attempt 1/4 started on FACEBOOK", attempt: 1, at: startedAt },
            { level: "error", message: "Upstream media container timed out (504). Retrying in 5s (attempt 2/4).", attempt: 1, at: minutesAfter(startedAt, 0.1) },
            { level: "error", message: "Upstream media container timed out (504). Retrying in 15s (attempt 3/4).", attempt: 2, at: minutesAfter(startedAt, 0.3) },
            { level: "error", message: "Upstream media container timed out (504). Retrying in 45s (attempt 4/4).", attempt: 3, at: minutesAfter(startedAt, 0.8) },
            { level: "error", message: "Publishing failed after 4 attempts: Upstream media container timed out (504).", attempt: 4, at: failedAt },
          ],
        },
        {
          platform: "INSTAGRAM",
          status: "FAILED",
          attempts: 4,
          lastError: "Meta rate limit reached while creating the post (429).",
          lastErrorCode: "RATE_LIMITED",
          logs: [
            { level: "info", message: "Attempt 1/4 started on INSTAGRAM", attempt: 1, at: startedAt },
            { level: "error", message: "Meta rate limit reached while creating the post (429). Retrying in 5s (attempt 2/4).", attempt: 1, at: minutesAfter(startedAt, 0.2) },
            { level: "error", message: "Meta rate limit reached while creating the post (429). Retrying in 15s (attempt 3/4).", attempt: 2, at: minutesAfter(startedAt, 0.4) },
            { level: "error", message: "Meta rate limit reached while creating the post (429). Retrying in 45s (attempt 4/4).", attempt: 3, at: minutesAfter(startedAt, 0.9) },
            { level: "error", message: "Publishing failed after 4 attempts: Meta rate limit reached while creating the post (429).", attempt: 4, at: failedAt },
          ],
        },
      ],
    });
  }

  // 10 ─ Rejected: demonstrates the claims validator
  {
    const created = at(2, 15, 0);
    const submitted = minutesAfter(created, 30);
    const rejected = minutesAfter(created, 90);
    const caption = `FREE COFFEE FOR A YEAR! 🚨

Our biggest giveaway ever — guaranteed free coffee every single day for one winner. 100% free, no strings attached, and we're definitely the cheapest coffee in India.

Only today! Comment YES below and DM us to claim your prize. Act now before it's gone!!!`;
    posts.push({
      title: "Free coffee for a year giveaway",
      topic: "A year-long free coffee giveaway",
      audience: AUDIENCE,
      tone: "Bold",
      platforms: ["INSTAGRAM"],
      caption,
      hashtags: ["#Giveaway", "#FreeCoffee", "#BrewAndBloom", "#Contest"],
      cta: "Comment YES below to enter.",
      imagePrompt: IMAGE_PROMPT("coffee giveaway announcement"),
      status: "REJECTED",
      createdAt: created,
      updatedAt: rejected,
      rejectedReason:
        "Prize promotions need legal sign-off and the caption makes unverifiable claims (“guaranteed”, “100%”, “cheapest in India”). Rewrite without the guarantees and we'll review again.",
      events: [
        { action: "SUBMITTED", actorName: OWNER_NAME, at: submitted },
        {
          action: "REJECTED",
          actorName: REVIEWER_NAME,
          at: rejected,
          note:
            "Prize promotions need legal sign-off and the caption makes unverifiable claims (“guaranteed”, “100%”, “cheapest in India”). Rewrite without the guarantees and we'll review again.",
        },
      ],
      jobs: [],
    });
  }

  return posts;
}

async function main() {
  if (process.env.RESET_DEMO === "true") {
    await resetDemo();
  }

  const existing = await prisma.user.findUnique({
    where: { email: DEMO_EMAIL },
  });
  if (existing) {
    console.log("✓ Demo workspace already exists — skipping seed.");
    console.log("  Login: demo@socialpilot.ai / demo1234");
    return;
  }

  console.log("→ Creating demo workspace…");
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const workspace = await prisma.workspace.create({
    data: {
      name: "Brew & Bloom Coffee Roasters",
      slug: DEMO_SLUG,
      industry: "Food & Beverage",
      description:
        "A small-batch specialty coffee roastery in Bengaluru, obsessed with ethically sourced beans and slow, honest coffee.",
      website: "https://brewandbloom.example.com",
      targetAudience: AUDIENCE,
      brandTone: "Friendly",
      brandHashtags: ["#BrewAndBloom", "#SlowCoffee"],
      bannedPhrases: [
        "cheapest coffee in India",
        "cures fatigue",
        "guaranteed energy boost",
      ],
      timezone: "Asia/Kolkata",
    },
  });

  const owner = await prisma.user.create({
    data: {
      email: DEMO_EMAIL,
      name: OWNER_NAME,
      passwordHash,
      role: "OWNER",
      avatarColor: "#8b5cf6",
      workspaceId: workspace.id,
    },
  });

  const reviewer = await prisma.user.create({
    data: {
      email: REVIEWER_EMAIL,
      name: REVIEWER_NAME,
      passwordHash,
      role: "REVIEWER",
      avatarColor: "#06b6d4",
      workspaceId: workspace.id,
    },
  });

  const specs = buildPosts();
  let index = 0;

  for (const spec of specs) {
    index += 1;
    const report = validateContent(
      { caption: spec.caption, hashtags: spec.hashtags, cta: spec.cta },
      { bannedPhrases: workspace.bannedPhrases, platforms: spec.platforms },
    );

    const post = await prisma.post.create({
      data: {
        workspaceId: workspace.id,
        createdById: owner.id,
        approvedById: spec.approvedAt ? reviewer.id : null,
        title: spec.title,
        topic: spec.topic,
        audience: spec.audience,
        tone: spec.tone,
        platforms: spec.platforms,
        caption: spec.caption,
        hashtags: spec.hashtags,
        cta: spec.cta,
        imagePrompt: spec.imagePrompt,
        status: spec.status,
        createdAt: spec.createdAt,
        updatedAt: spec.updatedAt ?? spec.createdAt,
        approvedAt: spec.approvedAt ?? null,
        publishedAt: spec.publishedAt ?? null,
        scheduledFor: spec.scheduledFor ?? null,
        rejectedReason: spec.rejectedReason ?? null,
        lastError: spec.lastError ?? null,
        version: spec.edited ? 2 : 1,
        aiProvider: "mock",
        aiModel: "socialpilot-demo-v1",
        qualityScore: report.score,
        qualityBreakdown: report.breakdown as unknown as Prisma.InputJsonValue,
        compliance: report as unknown as Prisma.InputJsonValue,
        generationMeta: {
          provider: "mock",
          model: "socialpilot-demo-v1",
          live: false,
          fallback: false,
          latencyMs: 940 + index * 37,
          promptVersion: "socialpilot-2026-02-v3",
          generatedAt: spec.createdAt.toISOString(),
          steps: [
            { key: "brief", label: "Campaign brief", status: "ok", detail: `${spec.platforms.join(" + ")} · ${spec.tone} tone`, ms: 2 },
            { key: "draft", label: "Draft generation", status: "ok", detail: "socialpilot-demo-v1", ms: 940 },
            { key: "compliance", label: "Brand-safety guardrail", status: "ok", detail: `Passed checks · score ${report.score}/100`, ms: 8 },
            { key: "finalize", label: "Platform formatting", status: "ok", detail: `${spec.hashtags.length} hashtags · CTA set`, ms: 1 },
            { key: "score", label: "Quality scoring", status: "ok", detail: `${report.score}/100 overall`, ms: 1 },
          ],
        } as Prisma.InputJsonValue,
      },
    });

    await prisma.postVersion.create({
      data: {
        postId: post.id,
        version: 1,
        source: "AI_GENERATION",
        title: spec.title,
        caption: spec.caption,
        hashtags: spec.hashtags,
        cta: spec.cta,
        editorId: owner.id,
        note: "Initial AI draft",
        createdAt: spec.createdAt,
      },
    });

    if (spec.edited) {
      await prisma.postVersion.create({
        data: {
          postId: post.id,
          version: 2,
          source: "MANUAL_EDIT",
          title: spec.title,
          caption: spec.caption,
          hashtags: spec.hashtags,
          cta: spec.cta,
          editorId: owner.id,
          note: "Tightened the opening line and added a concrete proof point.",
          createdAt: minutesAfter(spec.createdAt, 25),
        },
      });
    }

    if (spec.events.length > 0) {
      await prisma.approvalEvent.createMany({
        data: spec.events.map((event) => ({
          postId: post.id,
          actorId:
            event.actorName === OWNER_NAME
              ? owner.id
              : event.actorName === REVIEWER_NAME
                ? reviewer.id
                : null,
          actorName: event.actorName,
          action: event.action,
          note: event.note,
          metadata: event.metadata
            ? (JSON.parse(JSON.stringify(event.metadata)) as Prisma.InputJsonValue)
            : undefined,
          createdAt: event.at,
        })),
      });
    }

    for (const jobSpec of spec.jobs) {
      const idempotencyKey = `sp-${post.id}-${jobSpec.platform.toLowerCase()}`;
      const job = await prisma.publishJob.create({
        data: {
          postId: post.id,
          platform: jobSpec.platform,
          status: jobSpec.status,
          attempts: jobSpec.attempts,
          maxAttempts: 4,
          idempotencyKey,
          provider: "mock",
          providerRef: jobSpec.providerRef ?? null,
          providerUrl: jobSpec.providerRef
            ? `https://mock.socialpilot.dev/${jobSpec.platform.toLowerCase()}/${jobSpec.providerRef}`
            : null,
          lastError: jobSpec.lastError ?? null,
          lastErrorCode: jobSpec.lastErrorCode ?? null,
          scheduledFor: spec.scheduledFor ?? null,
          startedAt: jobSpec.attempts > 0 ? jobSpec.logs[0]?.at ?? spec.createdAt : null,
          processingAt: null,
          finishedAt:
            jobSpec.status === "PUBLISHED" || jobSpec.status === "FAILED"
              ? jobSpec.logs[jobSpec.logs.length - 1]?.at ?? spec.updatedAt ?? spec.createdAt
              : null,
          createdAt: spec.approvedAt ?? spec.createdAt,
          updatedAt: jobSpec.logs[jobSpec.logs.length - 1]?.at ?? spec.updatedAt ?? spec.createdAt,
          simulateFailure: jobSpec.simulateFailure ?? false,
        },
      });

      if (jobSpec.logs.length > 0) {
        await prisma.jobLog.createMany({
          data: jobSpec.logs.map((log) => ({
            jobId: job.id,
            attempt: log.attempt,
            level: log.level,
            message: log.message,
            createdAt: log.at,
          })),
        });
      }
    }

    console.log(
      `  · ${spec.status.padEnd(18)} ${spec.title} (quality ${report.score}/100)`,
    );
  }

  console.log("");
  console.log("✓ Demo workspace ready");
  console.log(`  Workspace : ${workspace.name}`);
  console.log(`  Login     : ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  console.log(`  Reviewer  : ${REVIEWER_EMAIL} / ${DEMO_PASSWORD}`);
  console.log(`  Posts     : ${specs.length}`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
