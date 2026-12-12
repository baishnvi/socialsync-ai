import { NextRequest } from "next/server";
import { apiHandler, readJson, requireApiSession } from "@/lib/api";
import { updatePostSchema } from "@/lib/validation";
import {
  deletePost,
  getPostDetail,
  updatePost,
} from "@/lib/post-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  return apiHandler(async () => {
    const session = await requireApiSession();
    const { id } = await params;
    return getPostDetail(session.workspace.id, id);
  });
}

export async function PATCH(request: NextRequest, { params }: Params) {
  return apiHandler(async () => {
    const session = await requireApiSession();
    const { id } = await params;
    const body = await readJson(request);
    const input = updatePostSchema.parse(body);
    return updatePost(session, id, input);
  });
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  return apiHandler(async () => {
    const session = await requireApiSession();
    const { id } = await params;
    await deletePost(session, id);
    return { success: true };
  });
}
