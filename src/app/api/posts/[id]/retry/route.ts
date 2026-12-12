import { NextRequest } from "next/server";
import { apiHandler, requireApiSession } from "@/lib/api";
import { retryPost } from "@/lib/post-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function POST(_request: NextRequest, { params }: Params) {
  return apiHandler(async () => {
    const session = await requireApiSession();
    const { id } = await params;
    return retryPost(session, id);
  });
}
