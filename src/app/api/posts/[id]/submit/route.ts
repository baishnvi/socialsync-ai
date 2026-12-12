import { NextRequest } from "next/server";
import { z } from "zod";
import { apiHandler, readJson, requireApiSession } from "@/lib/api";
import { submitPost } from "@/lib/post-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  note: z.string().trim().max(500).optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  return apiHandler(async () => {
    const session = await requireApiSession();
    const { id } = await params;
    const body = await readJson(request).catch(() => ({}));
    const input = schema.parse(body ?? {});
    return submitPost(session, id, input.note);
  });
}
