import { NextRequest } from "next/server";
import { apiHandler, readJson, requireApiSession } from "@/lib/api";
import { getPostDetail, applyGeneratedContent } from "@/lib/post-service";
import { runGenerationPipeline } from "@/lib/ai/pipeline";
import { normalizeHashtags, validateContent } from "@/lib/compliance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Params = { params: Promise<{ id: string }> };

/** Regenerates an existing post in place using its stored brief. */
export async function POST(request: NextRequest, { params }: Params) {
  return apiHandler(async () => {
    const session = await requireApiSession();
    const { id } = await params;
    const body = (await readJson(request).catch(() => ({}))) as {
      instructions?: string;
      nonce?: string;
    };

    const post = await getPostDetail(session.workspace.id, id);
    const workspace = session.workspace;

    const pack = await runGenerationPipeline({
      business: {
        name: workspace.name,
        industry: workspace.industry,
        description: workspace.description,
        website: workspace.website,
        targetAudience: workspace.targetAudience,
      },
      topic: post.topic,
      audience: post.audience || workspace.targetAudience || "our community",
      tone: post.tone || workspace.brandTone,
      platforms: post.platforms,
      instructions: body.instructions,
      bannedPhrases: workspace.bannedPhrases,
      brandHashtags: normalizeHashtags(workspace.brandHashtags),
      nonce: body.nonce ?? String(Date.now()),
    });

    const updated = await applyGeneratedContent(
      session,
      id,
      {
        title: pack.content.title || post.title,
        caption: pack.content.caption,
        hashtags: pack.content.hashtags,
        cta: pack.content.cta,
        imagePrompt: pack.content.imagePrompt || post.imagePrompt || "",
      },
      pack.meta as unknown as Record<string, unknown>,
      pack.compliance,
      "AI_REGENERATE",
    );

    return { post: updated, meta: pack.meta, compliance: pack.compliance };
  });
}

/** Applies deterministic compliance fixes (no AI call). */
export async function PUT(_request: NextRequest, { params }: Params) {
  return apiHandler(async () => {
    const session = await requireApiSession();
    const { id } = await params;
    const post = await getPostDetail(session.workspace.id, id);

    const { autoFixContent } = await import("@/lib/compliance");
    const fixed = autoFixContent(post, {
      bannedPhrases: session.workspace.bannedPhrases,
      platforms: post.platforms,
    });

    const report = validateContent(
      { caption: fixed.caption, hashtags: fixed.hashtags, cta: fixed.cta },
      {
        bannedPhrases: session.workspace.bannedPhrases,
        platforms: post.platforms,
      },
    );

    const updated = await applyGeneratedContent(
      session,
      id,
      {
        title: post.title,
        caption: fixed.caption,
        hashtags: fixed.hashtags,
        cta: fixed.cta,
        imagePrompt: post.imagePrompt ?? "",
      },
      {
        ...(post.generationMeta as Record<string, unknown> | null),
        autoFixedAt: new Date().toISOString(),
        autoFix: {
          replacedClaims: fixed.replacedClaims,
          removedPhrases: fixed.removedPhrases,
        },
      },
      report,
      "AUTO_FIX",
    );

    return {
      post: updated,
      compliance: report,
      fixes: {
        replacedClaims: fixed.replacedClaims,
        removedPhrases: fixed.removedPhrases,
      },
    };
  });
}
