import type { Metadata } from "next";
import { requireSession } from "@/lib/auth";
import { getAiRuntimeInfo } from "@/lib/ai/providers";
import { getPublishingProviderInfo } from "@/lib/publishing/provider";
import { SettingsView } from "@/components/settings/settings-view";
import type { WorkspaceDTO } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const session = await requireSession();
  const workspace = JSON.parse(
    JSON.stringify(session.workspace),
  ) as WorkspaceDTO;
  const ai = JSON.parse(JSON.stringify(getAiRuntimeInfo()));
  const publishing = JSON.parse(
    JSON.stringify(getPublishingProviderInfo()),
  );

  return (
    <SettingsView
      initialWorkspace={workspace}
      user={session.user}
      ai={ai}
      publishing={publishing}
    />
  );
}
