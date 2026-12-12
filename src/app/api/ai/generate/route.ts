import { NextRequest } from "next/server";
import { apiHandler, readJson, requireApiSession, rateLimit } from "@/lib/api";
import { generateSchema } from "@/lib/validation";
import { runGenerationPipeline } from "@/lib/ai/pipeline";
import { getAiRuntimeInfo } from "@/lib/ai/providers";
import { normalizeHashtags } from "@/lib/compliance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  return apiHandler(async () => {
    const session = await requireApiSession();
    rateLimit(`generate:${session.user.id}`, 12, 60_000);

    const body = await readJson(request);
    const input = generateSchema.parse(body);

    const workspace = session.workspace;
    const pack = await runGenerationPipeline({
      business: {
        name: workspace.name,
        industry: workspace.industry,
        description: workspace.description,
        website: workspace.website,
        targetAudience: workspace.targetAudience,
      },
      topic: input.topic,
      audience: input.audience,
      tone: input.tone,
      platforms: input.platforms,
      keywords: input.keywords,
      instructions: input.instructions,
      bannedPhrases: workspace.bannedPhrases,
      brandHashtags: normalizeHashtags(workspace.brandHashtags),
      nonce: input.nonce ?? String(Date.now()),
    });

    return {
      ...pack,
      runtime: getAiRuntimeInfo(),
    };
  });
}
