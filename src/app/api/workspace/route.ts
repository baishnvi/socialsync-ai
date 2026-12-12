import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiHandler, readJson, requireApiSession } from "@/lib/api";
import { workspaceSchema } from "@/lib/validation";
import { normalizeHashtags } from "@/lib/compliance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return apiHandler(async () => {
    const session = await requireApiSession();
    return session.workspace;
  });
}

export async function PATCH(request: NextRequest) {
  return apiHandler(async () => {
    const session = await requireApiSession();
    const body = await readJson(request);
    const input = workspaceSchema.parse(body);

    const workspace = await prisma.workspace.update({
      where: { id: session.workspace.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.industry !== undefined ? { industry: input.industry } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.website !== undefined ? { website: input.website } : {}),
        ...(input.targetAudience !== undefined
          ? { targetAudience: input.targetAudience }
          : {}),
        ...(input.brandTone !== undefined ? { brandTone: input.brandTone } : {}),
        ...(input.brandHashtags !== undefined
          ? { brandHashtags: normalizeHashtags(input.brandHashtags) }
          : {}),
        ...(input.bannedPhrases !== undefined
          ? {
              bannedPhrases: Array.from(
                new Set(
                  input.bannedPhrases
                    .map((phrase) => phrase.trim())
                    .filter(Boolean),
                ),
              ),
            }
          : {}),
        ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
      },
    });

    return workspace;
  });
}
