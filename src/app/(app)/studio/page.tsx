import type { Metadata } from "next";
import { requireSession } from "@/lib/auth";
import { getAiRuntimeInfo } from "@/lib/ai/providers";
import { StudioView } from "@/components/studio/studio-view";
import type { WorkspaceDTO } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "AI Studio" };

export default async function StudioPage() {
  const session = await requireSession();
  const workspace = JSON.parse(
    JSON.stringify(session.workspace),
  ) as WorkspaceDTO;
  const ai = JSON.parse(JSON.stringify(getAiRuntimeInfo()));

  return <StudioView workspace={workspace} initialAi={ai} />;
}
