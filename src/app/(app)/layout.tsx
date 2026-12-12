import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { getAiRuntimeInfo } from "@/lib/ai/providers";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const ai = getAiRuntimeInfo();

  return (
    <AppShell
      user={session.user}
      workspaceName={session.workspace.name}
      aiMode={ai.mode}
      aiLive={ai.live}
    >
      {children}
    </AppShell>
  );
}
