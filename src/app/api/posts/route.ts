import { NextRequest } from "next/server";
import { apiHandler, readJson, requireApiSession, ApiError } from "@/lib/api";
import { createPostSchema, listPostsQuerySchema } from "@/lib/validation";
import { createPost, listPosts } from "@/lib/post-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return apiHandler(async () => {
    const session = await requireApiSession();
    const query = Object.fromEntries(request.nextUrl.searchParams.entries());
    const parsed = listPostsQuerySchema.parse(query);
    return listPosts(session.workspace.id, parsed);
  });
}

export async function POST(request: NextRequest) {
  return apiHandler(async () => {
    const session = await requireApiSession();
    const body = await readJson(request);
    const input = createPostSchema.parse(body);

    if (!input.caption.trim()) {
      throw new ApiError("Caption is required.", 422, "CAPTION_REQUIRED");
    }

    const post = await createPost(session, {
      ...input,
      platforms: input.platforms,
      generationMeta: input.generationMeta ?? null,
    });

    return post;
  }, { status: 201 });
}
