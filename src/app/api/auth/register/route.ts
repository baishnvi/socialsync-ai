import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiHandler, readJson, rateLimit, ApiError } from "@/lib/api";
import { hashPassword, startSession } from "@/lib/auth";
import { registerSchema } from "@/lib/validation";
import { hashString, slugify } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AVATAR_COLORS = [
  "#8b5cf6",
  "#06b6d4",
  "#f59e0b",
  "#ec4899",
  "#10b981",
  "#6366f1",
];

async function uniqueSlug(base: string) {
  const root = slugify(base) || "workspace";
  let slug = root;
  let attempt = 1;
  while (await prisma.workspace.findUnique({ where: { slug } })) {
    attempt += 1;
    slug = `${root}-${attempt}`;
    if (attempt > 20) {
      slug = `${root}-${Math.random().toString(36).slice(2, 7)}`;
      break;
    }
  }
  return slug;
}

export async function POST(request: NextRequest) {
  return apiHandler(async () => {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    rateLimit(`register:${ip}`, 8, 10 * 60_000);

    const body = await readJson(request);
    const input = registerSchema.parse(body);

    const existing = await prisma.user.findUnique({
      where: { email: input.email },
    });
    if (existing) {
      throw new ApiError(
        "An account with this email already exists. Try signing in.",
        409,
        "EMAIL_TAKEN",
      );
    }

    const slug = await uniqueSlug(input.businessName);
    const passwordHash = await hashPassword(input.password);
    const avatarColor =
      AVATAR_COLORS[hashString(input.email) % AVATAR_COLORS.length];

    const user = await prisma.$transaction(async (tx) => {
      const workspace = await tx.workspace.create({
        data: {
          name: input.businessName,
          slug,
          industry: input.industry ?? "",
          targetAudience: "",
          brandTone: "professional",
        },
      });
      return tx.user.create({
        data: {
          email: input.email,
          name: input.name,
          passwordHash,
          avatarColor,
          role: "OWNER",
          workspaceId: workspace.id,
        },
        include: { workspace: true },
      });
    });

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
  }, { status: 201 });
}
