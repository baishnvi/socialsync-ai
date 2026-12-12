import { NextRequest } from "next/server";
import { apiHandler, readJson, requireApiSession } from "@/lib/api";
import { rejectSchema } from "@/lib/validation";
import { rejectPost } from "@/lib/post-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  return apiHandler(async () => {
    const session = await requireApiSession();
    const { id } = await params;
    const body = await readJson(request);
    const input = rejectSchema.parse(body);
    return rejectPost(session, id, input.reason);
  });
}
