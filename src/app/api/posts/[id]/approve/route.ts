import { NextRequest } from "next/server";
import { apiHandler, readJson, requireApiSession } from "@/lib/api";
import { approveSchema } from "@/lib/validation";
import { approvePost } from "@/lib/post-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

type Params = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  return apiHandler(async () => {
    const session = await requireApiSession();
    const { id } = await params;
    const body = await readJson(request);
    const input = approveSchema.parse(body);
    return approvePost(session, id, input);
  });
}
