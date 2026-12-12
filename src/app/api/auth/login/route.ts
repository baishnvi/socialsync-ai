import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiHandler, readJson, rateLimit, ApiError } from "@/lib/api";
import { startSession, verifyPassword } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  return apiHandler(async () => {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    rateLimit(`login:${ip}`, 15, 5 * 60_000);

    const body = await readJson(request);
    const input = loginSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { email: input.email },
      include: { workspace: true },
    });

    if (!user) {
      throw new ApiError(
        "Email or password is incorrect.",
        401,
        "INVALID_CREDENTIALS",
      );
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      throw new ApiError(
        "Email or password is incorrect.",
        401,
        "INVALID_CREDENTIALS",
      );
    }

    await startSession({
      sub: user.id,
      wid: user.workspaceId,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarColor: user.avatarColor,
      },
      workspace: user.workspace,
    };
  });
}
