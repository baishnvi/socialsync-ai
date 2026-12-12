import { z } from "zod";

export const platformEnum = z.enum(["FACEBOOK", "INSTAGRAM"]);

const POST_STATUS_VALUES = [
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
  "REJECTED",
  "SCHEDULED",
  "QUEUED",
  "PROCESSING",
  "PUBLISHED",
  "PARTIALLY_PUBLISHED",
  "FAILED",
  "CANCELLED",
] as const;

const JOB_STATUS_VALUES = [
  "SCHEDULED",
  "QUEUED",
  "PROCESSING",
  "PUBLISHED",
  "FAILED",
  "CANCELLED",
] as const;

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(120),
  businessName: z
    .string()
    .trim()
    .min(2, "Business name is required")
    .max(80),
  industry: z.string().trim().max(80).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const generateSchema = z.object({
  topic: z.string().trim().min(3, "Describe the topic (at least 3 characters)").max(300),
  audience: z.string().trim().min(2, "Describe the target audience").max(160),
  tone: z.string().trim().min(2).max(40),
  platforms: z.array(platformEnum).min(1, "Select at least one platform"),
  keywords: z.array(z.string().trim().max(40)).max(8).optional(),
  instructions: z.string().trim().max(800).optional(),
  nonce: z.string().max(80).optional(),
});

const hashtagsSchema = z
  .array(z.string().trim().max(60))
  .min(0)
  .max(30)
  .transform((tags) => tags.slice(0, 30));

export const createPostSchema = z.object({
  title: z.string().trim().min(2, "Add a title").max(140),
  topic: z.string().trim().min(2).max(300),
  audience: z.string().trim().min(2).max(160),
  tone: z.string().trim().min(2).max(40),
  platforms: z.array(platformEnum).min(1, "Select at least one platform"),
  caption: z
    .string()
    .trim()
    .min(1, "Caption is required")
    .max(2200, "Instagram captions are limited to 2200 characters"),
  hashtags: hashtagsSchema,
  cta: z.string().trim().max(180).default(""),
  imagePrompt: z.string().trim().max(500).optional().nullable(),
  tags: z.array(z.string().trim().max(30)).max(10).optional(),
  aiProvider: z.string().max(40).optional().nullable(),
  aiModel: z.string().max(80).optional().nullable(),
  generationMeta: z.record(z.string(), z.unknown()).optional().nullable(),
  qualityScore: z.number().int().min(0).max(100).optional().nullable(),
  qualityBreakdown: z.record(z.string(), z.number()).optional().nullable(),
  saveAs: z.enum(["DRAFT", "PENDING_APPROVAL"]).optional(),
});

export const updatePostSchema = z
  .object({
    title: z.string().trim().min(2).max(140).optional(),
    topic: z.string().trim().min(2).max(300).optional(),
    audience: z.string().trim().min(2).max(160).optional(),
    tone: z.string().trim().min(2).max(40).optional(),
    platforms: z.array(platformEnum).min(1).optional(),
    caption: z.string().trim().min(1).max(2200).optional(),
    hashtags: hashtagsSchema.optional(),
    cta: z.string().trim().max(180).optional(),
    imagePrompt: z.string().trim().max(500).nullable().optional(),
    tags: z.array(z.string().trim().max(30)).max(10).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Nothing to update",
  });

export const approveSchema = z.object({
  mode: z.enum(["now", "schedule"]),
  scheduledFor: z.string().datetime({ offset: true }).optional(),
  simulateFailure: z.boolean().optional(),
  note: z.string().trim().max(500).optional(),
});

export const rejectSchema = z.object({
  reason: z.string().trim().min(3, "Add a short reason for the reviewer").max(500),
});

export const cancelSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export const listPostsQuerySchema = z.object({
  status: z.enum(["ALL", ...POST_STATUS_VALUES]).optional(),
  platform: z.enum(["ALL", "FACEBOOK", "INSTAGRAM"]).optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
  pageSize: z.coerce.number().int().min(5).max(50).optional(),
  sort: z.enum(["newest", "oldest", "scheduled"]).optional(),
});

export const listJobsQuerySchema = z.object({
  status: z.enum(["ALL", ...JOB_STATUS_VALUES]).optional(),
  platform: z.enum(["ALL", "FACEBOOK", "INSTAGRAM"]).optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
  pageSize: z.coerce.number().int().min(5).max(50).optional(),
});

export const workspaceSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  industry: z.string().trim().max(80).optional(),
  description: z.string().trim().max(600).optional(),
  website: z
    .union([z.string().trim().url("Enter a valid URL"), z.literal("")])
    .optional(),
  targetAudience: z.string().trim().max(200).optional(),
  brandTone: z.string().trim().max(40).optional(),
  brandHashtags: z.array(z.string().trim().max(50)).max(20).optional(),
  bannedPhrases: z.array(z.string().trim().max(80)).max(30).optional(),
  timezone: z.string().trim().max(60).optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type GenerateInput = z.infer<typeof generateSchema>;
export type CreatePostPayload = z.infer<typeof createPostSchema>;
export type UpdatePostPayload = z.infer<typeof updatePostSchema>;
export type ApprovePayload = z.infer<typeof approveSchema>;
