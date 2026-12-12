import { apiHandler } from "@/lib/api";
import { endSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  return apiHandler(async () => {
    await endSession();
    return { success: true };
  });
}
